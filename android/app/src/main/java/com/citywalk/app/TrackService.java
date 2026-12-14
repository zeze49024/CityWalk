package com.citywalk.app;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.*;
import android.os.*;
import java.io.*;

public class TrackService extends Service implements LocationListener {
    static volatile boolean active;
    private LocationManager manager;
    private Location previous;
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if("stop".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("walk","探索轨迹",NotificationManager.IMPORTANCE_LOW));
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,TrackService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        Notification notification=new Notification.Builder(this,"walk").setSmallIcon(R.drawable.walk_pin)
            .setContentTitle("CityWalk 正在记录轨迹").setContentText("点按返回本次探索").setContentIntent(open)
            .setOngoing(true).addAction(new Notification.Action.Builder(null,"停止记录",stop).build()).build();
        try{
            startForeground(41,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            manager=getSystemService(LocationManager.class);
            manager.requestLocationUpdates("gps",5000,6,this);
            active=true;
        }catch(RuntimeException e){stopSelf();}
        return START_NOT_STICKY;
    }
    @Override public void onLocationChanged(Location p){
        if(!active || p.getAccuracy()>50 || (previous!=null && previous.distanceTo(p)<6))return;
        try(FileWriter writer=new FileWriter(new File(getFilesDir(),"track.csv"),true)){
            writer.write(p.getLongitude()+","+p.getLatitude()+"\n");
            previous=p;
        }catch(IOException e){stopSelf();}
    }
    public void onProviderDisabled(String p){stopSelf();}
    public void onProviderEnabled(String p){}
    public void onStatusChanged(String p,int status,Bundle extras){}
    @Override public void onDestroy(){
        active=false;
        if(manager!=null)manager.removeUpdates(this);
        super.onDestroy();
    }
}

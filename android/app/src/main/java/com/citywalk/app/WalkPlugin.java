package com.citywalk.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.hardware.*;
import android.location.*;
import android.net.Uri;
import android.os.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name="Walk", permissions={
    @Permission(alias="gps", strings={Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}),
    @Permission(alias="notice", strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class WalkPlugin extends Plugin implements SensorEventListener {
    private final ExecutorService reader=Executors.newSingleThreadExecutor();
    private SensorManager sensors;
    private long last, cooldown;
    private int peaks;
    private LocationManager manager;
    private boolean requested;
    private final LocationListener listener=new LocationListener(){
        public void onLocationChanged(Location loc) {
            if (SystemClock.elapsedRealtime()-loc.getElapsedRealtimeNanos()/1000000>30000) return;
            JSObject data=new JSObject();
            data.put("lat",loc.getLatitude());
            data.put("lng",loc.getLongitude());
            data.put("accuracy",loc.getAccuracy());
            data.put("time",loc.getTime());
            notifyListeners("fix",data);
        }
        public void onProviderDisabled(String p) {}
        public void onProviderEnabled(String p) {}
        public void onStatusChanged(String p,int status,Bundle extras) {}
    };
    @Override public void load(){
        sensors=getContext().getSystemService(SensorManager.class);
        manager=getContext().getSystemService(LocationManager.class);
    }
    @Override protected void handleOnResume(){
        Sensor accelerometer=sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if(accelerometer!=null) sensors.registerListener(this,accelerometer,SensorManager.SENSOR_DELAY_GAME);
        if(requested) listen();
    }
    @Override protected void handleOnPause(){
        sensors.unregisterListener(this);
        manager.removeUpdates(listener);
    }
    @Override protected void handleOnDestroy(){reader.shutdown();}
    public void onAccuracyChanged(Sensor sensor,int accuracy){}
    public void onSensorChanged(SensorEvent e){
        float[] v=e.values;
        long now=e.timestamp/1000000;
        if(now<cooldown || now-last<120 || v[0]*v[0]+v[1]*v[1]+v[2]*v[2]<500) return;
        peaks=now-last<550?peaks+1:1;
        last=now;
        if(peaks>=3){
            peaks=0;
            cooldown=now+3500;
            notifyListeners("shake",new JSObject());
        }
    }
    private boolean listen(){
        if(getPermissionState("gps")!=PermissionState.GRANTED || !manager.isLocationEnabled())return false;
        manager.removeUpdates(listener);
        boolean enabled=false;
        for(String provider:new String[]{"gps","network","fused"}){
            if(manager.isProviderEnabled(provider)){
                manager.requestLocationUpdates(provider,4000,2,listener,Looper.getMainLooper());
                enabled=true;
            }
        }
        return enabled;
    }
    @PluginMethod public void locate(PluginCall call){
        if(getPermissionState("gps")!=PermissionState.GRANTED)requestPermissionForAlias("gps",call,"onGps");
        else onGps(call);
    }
    @PermissionCallback private void onGps(PluginCall call){
        requested=listen();
        if(!requested)call.reject("请开启定位服务并允许精确定位");
        else call.resolve();
    }
    @PluginMethod public void start(PluginCall call){
        if(Build.VERSION.SDK_INT>=33 && getPermissionState("notice")!=PermissionState.GRANTED)
            requestPermissionForAlias("notice",call,"record");
        else record(call);
    }
    @PermissionCallback private void record(PluginCall call){
        if(!requested || !manager.isProviderEnabled("gps") || getPermissionState("gps")!=PermissionState.GRANTED ||
            (Build.VERSION.SDK_INT>=33 && getPermissionState("notice")!=PermissionState.GRANTED)){
            call.reject("记录轨迹需要 GPS、精确定位和通知权限");
            return;
        }
        try{
            getContext().startForegroundService(new Intent(getContext(),TrackService.class));
            call.resolve();
        }catch(Exception e){call.reject("请返回应用前台再开始记录");}
    }
    @PluginMethod public void status(PluginCall call){
        JSObject obj=new JSObject();
        obj.put("active",TrackService.active);
        call.resolve(obj);
    }
    @PluginMethod public void stop(PluginCall call){
        getContext().stopService(new Intent(getContext(),TrackService.class));
        reader.execute(()->{
            JSArray points=new JSArray();
            File file=new File(getContext().getFilesDir(),"track.csv");
            if(file.exists()){
                try(BufferedReader r=new BufferedReader(new FileReader(file))){
                    String line;
                    while((line=r.readLine())!=null){
                        String[] xy=line.split(",");
                        if(xy.length!=2)continue;
                        JSArray p=new JSArray();
                        p.put(Double.parseDouble(xy[0]));
                        p.put(Double.parseDouble(xy[1]));
                        points.put(p);
                    }
                }catch(Exception e){call.reject("轨迹读取失败");return;}
            }
            JSObject result=new JSObject();
            result.put("points",points);
            call.resolve(result);
        });
    }
    @PluginMethod public void clear(PluginCall call){
        new File(getContext().getFilesDir(),"track.csv").delete();
        call.resolve();
    }
    @PluginMethod public void navigate(PluginCall call){
        Uri url=Uri.parse(call.getString("url",""));
        if(!"https".equals(url.getScheme()) || !"uri.amap.com".equals(url.getHost())){call.reject("无效的导航地址");return;}
        try{getActivity().startActivity(new Intent(Intent.ACTION_VIEW,url));call.resolve();}
        catch(Exception e){call.reject("没有可用的导航应用");}
    }
}

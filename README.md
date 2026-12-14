# CityWalk · 城市漫游

不知道去哪？摇一摇，出发。

CityWalk 是一款面向 Android 10 及以上系统的本地城市探索应用，采用 React 19、Tailwind CSS 4、Capacitor 8 和高德地图。当前开发版本为 0.1.0-beta1。

<p>
  <img width="24%" alt="日间演示地图" src="docs/home.png" />
  <img width="24%" alt="探索选项" src="docs/options.png" />
  <img width="24%" alt="摇一摇搜索" src="docs/scanning.png" />
  <img width="24%" alt="夜间盲盒" src="docs/blind.png" />
</p>

## 体验

未配置高德时，首页显示「演示地图」。云川市、地点和街道均为虚构，路线与到达操作仅供体验。屏幕左上角的 CityWalk 或从底部上滑可打开设置。

1. 选择步行、骑行、驾车或公交，调整半径和类别。支持普通探索和盲盒探索。半径以直线距离计算。
2. 在「挑战」选择限时挑战或随机事件。限时挑战需要可用路线，按预计用时的 1.5 倍向上取整，至少 10 分钟。随机事件只在步行和公交模式中出现。
3. 摇动安卓手机或轻点「摇一摇探索」。普通模式可先收藏、换一个或出发。盲盒模式接受后用指向箭头和距离探索，随时可以揭晓。
4. 出发后按需开启轨迹记录。真实模式中，应用在前台启动定位服务并显示常驻通知，可从通知停止记录。演示模式用「模拟抵达」体验打卡。
5. 在 100 米范围内滑动打卡。真实定位还要求精度不超过 60 米且采样不超过 30 秒。每次获得 50 XP，限时和随机事件分别可增加 30 和 15 XP。
6. 在「足迹」查看地图、热力图、记录轨迹、日历和月度或年度统计。点击记录右侧的地图按钮可添加照片及日记。等级、徽章、城市图鉴和收藏位于「我的」。

## 启用真实地图

公开 APK 不含开发者凭据，默认使用演示地图。轻点左上角 CityWalk，进入「我的 → 高德地图」，保存自己的配置后应用会重新加载。设备内设置优先，切换地图前需结束探索。

- **个人直连**　填写同一 Web 端 JS API 的 Key 和安全密钥。无需自建服务器。凭据会保存在本机，可从设备中提取，仅用于可信设备上的个人测试。
- **安全代理**　填写 Web 端 JS API Key 和 HTTPS 安全代理地址。也可复制 `.env.example` 到 `.env.local`，设置 `VITE_AMAP_KEY` 和 `VITE_AMAP_SERVICE_HOST` 后重新构建。

- 安全代理形如 `https://your-domain.example/_AMapService`。按[高德 JS API 安全密钥指南](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)在服务端配置，并限制允许的来源与调用量。使用代理时请将安全密钥留在服务端。请勿提交任何凭据到 Git。构建时填写的 Web Key 在客户端可见。
- 使用[高德 URI 路径规划](https://lbs.amap.com/api/uri-api/guide/travel/route)打开外部导航。地点搜索按所选分类请求，营业信息和照片视服务返回而定。公交路线以目的地城市查询，跨城可能无法规划。
- 高德服务需要网络。定位、坐标转换、地点查询、路线规划和显示地图会向地图服务发送相关坐标，保存轨迹时还需转换轨迹点。用户记录通过 IndexedDB 存储在本机，演示数据和真实数据分开。清除应用数据会移除本机记录。
- 后台轨迹采用 [Android 定位前台服务](https://developer.android.com/develop/background-work/services/fgs/service-types)。需要开启精确定位和通知。强行停止应用或关闭 GPS 可能中断记录。未完成的轨迹临时保留在应用私有目录，打卡或放弃探索后清理。

每次摇一摇会从已选类别中随机抽一类查询。在原地使用「换一个」会优先复用五分钟内的候选地点。若高德返回 [10044](https://lbs.amap.com/api/web-service/tools/info)，请检查账号当日配额。获取位置后可在「探索设置」底部选择「在地图上选点」，直接点地图指定目的地，或从「我的」打开收藏。路线规划仍取决于对应服务的可用性。

## 开发与测试

建议 Node.js 22.18 以上、JDK 21、Android SDK 36。设备需要现代 Android System WebView，玻璃折射使用 WebGL2。原版 [Liquid Glass](https://github.com/bilalgursen/liquid-glass) 源码保留在 `src/components/liquid-glass`，许可证见 [MIT](public/liquid-glass-LICENSE.txt)。

```powershell
npm ci
npm run dev
```

在另一个终端进行验证。浏览器端到端测试使用无密钥的演示配置。

```powershell
npm test
npm run build
npx playwright install chromium
node tests/smoke.mjs
node tests/amap.mjs
npx cap sync android
Set-Location android
.\gradlew.bat :app:compileDebugJavaWithJavac
```

个人调试包可将 `VITE_AMAP_KEY` 和 `VITE_AMAP_SECURITY_CODE` 写入已忽略的 `.env.personal.local`，确保没有同时设置代理。运行以下命令同步个人构建。安装包中的凭据可以被提取，禁止将该包或配置文件公开。后续公开构建前，使用干净配置执行上面的标准构建并重新同步。

```powershell
npm run build:personal
$env:CITYWALK_PERSONAL = "1"
try { npx cap sync android } finally { Remove-Item Env:CITYWALK_PERSONAL }
```

用 Android Studio 打开 `android` 工程进行设备测试。前端改动后需重新构建并同步。请在手机上单独验证权限拒绝与恢复、摇一摇、实际定位偏差、四种路线、导航跳转、锁屏记录和通知停止。


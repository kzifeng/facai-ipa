# 发财 · 六页 WKWebView 壳（未签名 ipa）

SwiftUI App 生命周期（iOS 14.0+），6 个 Tab 各挂一个 WKWebView：

| # | 标签 | 图标（SF Symbol） | 页面 | 端口 |
|---|------|------------------|------|------|
| 0 | 十维 / 连错 | xmark.circle | 10d-lk.html | 47831 |
| 1 | 十维 / 连错V2 | xmark.circle.fill | 10d-lk2.html | 47832 |
| 2 | 十维 / 连对 | checkmark.circle | 10d-ld.html | 47833 |
| 3 | 十维 / 连对V2 | checkmark.circle.fill | 10d-ld2.html | 47834 |
| 4 | 853 / 生肖 | hare.fill | 853-zs.html | 47835 |
| 5 | 743 / 尾数 | number.circle.fill | 743-ws.html | 47836 |

要点：

- 底部栏自绘原生 HStack（系统 `.tabItem` 只吃一个 Image + 一个 Text，双行 Text 会被丢弃），6 项等分、选中紫色高亮。
- 六页 ZStack + opacity 常驻保活，切 Tab 不销毁、不重载、不丢 localStorage。
- 一页一端口（localStorage 按 origin 隔离，端口即 origin，共用会串味）；回环绑定失败降级普通绑定重试一次；服务起不来回退 file:// 并 1.5s 重试，就绪自动切回 http。
- `GET /api/history?src=xinao|laogang|xianggang`：URLSession 代取源站 wuweicb1.com（桌面 Chrome UA），3 次指数退避，成功落盘缓存、失败回吐上次缓存，启动预热三源。
- 数据不经过任何第三方公共代理：注入覆盖 `window.srcBuildStages` 只留「本地服务→直连」两级，并劫持 fetch/XHR 拒绝代理域名。
- 移动端适配只靠外部 `wf-adapt.css` / `wf-adapt.js`，页面业务逻辑零改动。
- 页面资源打进 ipa 的 `Web/` 目录，禁止 file:// 直载（仅作服务不可用时的兜底）。

## 构建（GitHub Actions）

`actions/workflows` → build-ipa：macos-15-intel + Xcode 16 + xcodegen 2.46（objectVersion 77 工程必须 Xcode 16 才能打开），`xcodebuild CODE_SIGNING_ALLOWED=NO` 出未签名 app，手工组装 `Payload/` zip 成 ipa 上传 artifact。图标由 actool 编译成 Assets.car，`tools/merge_icons.py` 把 CFBundleIcons 合并回 Info.plist。

## 本地验收

```
npm install
npm run qa     # puppeteer + 本地 Chrome，320/360/375/390/414/430 + 横屏，逐 Tab 灌真实数据断言
npm run icon   # icon/icon.html → 1024px PNG
```

版本规则：页面内容改动 +0.0.1 / build+1；增删 Tab 等结构改动 +0.1.0。project.yml 与 Info.plist 两处同步。

# bilibili-project

>## 免责声明
>
>本项目是为个人学习而写的仿 B 站网页端练手项目，**非商业项目，与哔哩哔哩（bilibili）官方没有任何关联，也未获得其授权或背书**。
>
>**数据来源**：
>
>- 演示用的部分视频数据（标题、封面、简介、标签、播放量、时长，以及约 80 条 720P 视频文件）通过 B 站网页端的公开接口（`api.bilibili.com`）获取，仅用于项目的功能演示与技术验证；
>- 只获取公开可见的内容，没有绕过登录、付费、会员、加密等任何访问控制，也没有使用任何非公开接口；
>- 获取量很小，合计不足百条，不构成对 B 站服务的批量爬取、镜像或数据分发；
>
>**版权归属**：
>
>- 视频、封面、标题、简介、弹幕等内容的著作权归各 UP 主及/或哔哩哔哩所有，本项目不对上述内容主张任何权利；
>- 仓库中不包含大规模视频文件，仅在服务器部署少量用于演示的视频、封面数据；如权利人认为相关内容侵犯其合法权益，请通过 Issue 或邮件联系，我会在收到通知后尽快删除。



## 项目简介

仿写B站网页端的个人前端项目

请注意：

- 本仓库为前端部分，后端部分参见[GitHub - Anchor6777/bilibili-project-backend: 仿写b站web端—后端部分 · GitHub](https://github.com/Anchor6777/bilibili-project-backend)

- 目前项目已部署上线，项目地址：http://49.233.151.98/

- 功能演示视频的图床搭在github，需要科学上网并且加载比较慢，还请耐心等待：）

## 技术栈

- 语言：TS + JS
- 框架/脚手架：Vue3 + Vite
- 路由：Vue-Router
- 网络请求库：Axios
- 组件库：Naive UI
- 状态管理：Pinia
- 图床：PicGo
- 其他第三方库：DPlayer（视频播放器）、lodash.js（工具库，提供防抖、节流等工具函数）、dayjs（日期处理库）



## 主要页面/功能介绍

### 1. 首页

#### 1.1 登录：

采用双Token登录机制（token、refreshToken），只要用户最近登陆过网站，就不需要重新登陆。

同时避免基于session的登录方式的两个缺点：

1. 服务端需要保存状态信息，不支持分布式系统，A服务器保存了session对象，但B服务器没有。
2. 服务器重启后，登录信息全部失效，因为内存被清空

演示：

https://github.com/user-attachments/assets/292a7ca9-a52e-4e68-88d0-d9e5b9b7f250

---

#### 1.2 仿b站首页头图的视差交互效果

给不同的图层添加不同的变换效果（平移、旋转、缩放），形成视差效果，画面会变得栩栩如生 : ）

实现方式：给图片添加鼠标事件监听（mouseMove、mouseEnter、mouseLeave），根据鼠标的水平偏移距离计算css transform属性。

演示：

https://github.com/user-attachments/assets/a8809864-62c7-45a6-9ffe-e0a0aae196bf

---

#### 1.3 推荐视频列表

监听页面滑动事件，当页面快滑到底部时（根据`scrollHeight`、`scrollOffset`、clientHeight等属性判断），自动加载下一页数据（获取视频列表接口做了分页设计）

演示：

https://github.com/user-attachments/assets/e29ab562-84fe-442e-b485-184306963ee7



### 2. 视频详情页

#### 2.1 视频播放 / 发送弹幕

基于DPlayer API实现

右侧弹幕列表使用了虚拟列表优化性能。一条视频可能有成千上万条弹幕，如果一次性全渲染出来，布局和渲染的时间会很长，可能会造成性能问题。通过虚拟列表，只去渲染可见的弹幕，可以很好地解决这个问题。

演示：

https://github.com/user-attachments/assets/00ff9b79-c215-415f-9351-7e509073ac67

---

#### 2.2 视频评论

仿照B站的视频评论设计，将评论分为两级（视频的评论为一级评论，评论的评论为二级评论）。

存在多条二级评论时，可以展开收起二级评论列表。

演示：

https://github.com/user-attachments/assets/76191350-83ff-4c37-8b83-ef06a4635df1

---

#### 2.3 相关视频列表

通过`position: sticky`实现了吸顶效果，滑动评论列表时会一直挂在页面顶部。

演示：

https://github.com/user-attachments/assets/05f97d23-068b-4ee4-8a4f-3a134cde1971



### 3. 聊天消息页

#### 3.1 实时聊天

基于websocket实现了实时聊天功能，演示：

https://github.com/user-attachments/assets/59201dfd-bf4e-46f1-b0ca-7814a68c2b8f

并且实现了心跳保活、断线重连机制：

- **心跳保活机制**：主流服务器例如tomcat在管理ws连接时，如果一段时间内没有消息往返，就会释放连接导致连接断开。通过定时器定期发送心跳消息保活
- **断线重连机制**：监听到ws的close事件后，关闭旧连接，不断尝试创建新连接。采取指数退避策略，重连间隔呈指数级增长，同时设置最大重连次数



### 4. 个人信息页

通过点击视频卡片的作者昵称，即可跳转到个人信息页，会显示该用户的个人信息：

- 粉丝数 / 关注数
- 发布的视频
- 个人资料

#### 4.1 粉丝功能（关注/取关）

个人信息页会显示用户的粉丝数/关注数，点击上方关注按钮，即可关注/取关该用户（不能关注自己）

演示：

https://github.com/user-attachments/assets/c2fad4ee-c773-4c48-8914-de4cb4b596a5



## 屏幕适配（正在实现中）

基于CSS 媒体查询`@media`，设置断点。当窗口宽度超过阈值时，改变页面样式（例如首页网格布局在4列/5列间切换）。

同时给内容区域设置最小、最大宽度：

- 当窗口过窄时，内容区域分配不到足够的空间时，不再缩小，展示横向滚动条，避免页面变形
- 当窗口过宽时，多余空间分配给两侧边距（响应式设计）



## 部署相关

目前项目已部署上线，项目地址：http://49.233.151.98/

目前没有开启https，因为申请CA证书需要已备案的域名，考虑时间和金钱成本暂未申请。

### 线上环境（云服务器）

- 腾讯云2核2G轻量应用服务器，镜像：Ubuntu 22.04 LTS
- 反向代理：Nginx

### 开发环境

通过vite proxy配置开发代理服务器，将请求转发到本地的后台服务，解决跨域问题

![](https://raw.githubusercontent.com/Anchor6777/picture-bed/master/pic/20261119141700511.png)

## 全自动CI/CD

本项目基于`Github Actions`工作流，实现了当有代码push到master分支时，自动构建打包、部署到服务器

整体的工作流：

```
git push origin master
  ↓ GitHub 收到 push 事件
  ↓ 匹配 on.push.branches=master → 启动 workflow
  ↓ 分配一台 Ubuntu VM
1. checkout         → 代码上传到 VM 的 workspace
2. setup-node       → 装 Node 22
3. npm ci           → 装项目依赖
4. npm run build    → 产出 dist
5. Setup SSH        → 写私钥、抓主机指纹
6. rsync            → dist 上传到 /var/www/bili
7. Verify           → 服务器上 curl 测试一次，确认状态码是否为200
  ↓ 全绿：Actions 页面打勾, 部署完成
```




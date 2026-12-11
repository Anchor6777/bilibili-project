import { getToken } from "./constant";

export type WsEvent = "connecting" | "open" | "close" | "error" | "message";

export type WsState = Extract<WsEvent, "connecting" | "open" | "close">;

export interface WsConnectingInfo {
  phase: "initial" | "reconnect"; // 初始化 / 重连
  attempt: number; // 当前重连次数，0 表示首次连接
  maxAttempts: number; // 最大重连次数
  delay: number; // 本次退避时长（毫秒）
}

export type CloseReason = "normal" | "manual" | "exhausted" | "unauthorized";

export interface WsCloseInfo {
  cause: CloseReason;
}

/**
 * WebSocket封装类，实现了如下功能：
 *   - 断线重连。采用指数退避重连策略，每次重连的间隔呈指数级增长（2秒、4秒、8秒...）
 *   - 心跳机制。保证ws连接存活。
 */
export class WebSocketClient {
  // 服务器url
  private url: string = "";
  // socket实例
  private socket: WebSocket | undefined = undefined;

  // 重连次数
  private reconnectTimes = 0;
  // 最大重连次数
  private maxReconnectTimes = 10;
  // 重连间隔
  private reconnectInterval = 1000 * 2; // 2秒
  // 最大重连间隔
  private maxReconnectInterval = 1000 * 30;
  // 重连退避的抖动系数，
  // 假设重连间隔为2s，抖动系数0.5，抖动后的重连时间在[1s...2s]之间波动
  private jitterRatio = 0.5;

  // 发送心跳的定时器id
  private heartbeatTimer: number | undefined = undefined;
  // 重连定时器id
  private reconnectTimer: number | undefined = undefined;
  // 心跳消息的发送间隔
  private heartbeatInterval = 1000 * 30;

  // 保存事件回调
  private listeners: Record<WsEvent, Function[]> = {
    open: [],
    close: [],
    error: [],
    message: [],
    connecting: [],
  };

  // ws状态
  private state: WsState = "connecting";

  private setState(s: WsState, payload?: WsConnectingInfo | WsCloseInfo) {
    if (this.state === s && payload === undefined) return;
    this.state = s;
    this.dispatchEvent(s, payload);
  }

  // 手动停止标记位
  private stopSelf = false;

  constructor(url: string) {
    this.url = url;
  }

  /**
   * 启动websocket
   * 1.边界判断
   * 2.创建ws实例
   * 3.给ws添加监听器
   */
  private openSocket() {
    // 已经启动，直接返回
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      console.log("已存在open状态的ws实例, 请勿重复启动");
      return;
    }
    if (!getToken()) {
      console.log("token不存在, 请先登录");
      this.setState("close", { cause: "unauthorized" });
      return;
    }
    // 调用close手动关闭，不再重连
    if (this.stopSelf) {
      return;
    }

    // 首次连接时
    if (this.reconnectTimes === 0) {
      this.setState("connecting", {
        phase: "initial",
        attempt: 0,
        maxAttempts: this.maxReconnectTimes,
        delay: -1,
      });
    }
    console.log("ws启动中...");

    let urlWithToken = `${this.url}?token=${getToken()}`;
    // 当前这一代连接。回调里用它和 this.socket 比对，
    // 判断自己是否已被新连接取代，旧连接的事件必须丢弃
    const sock = new WebSocket(urlWithToken);
    this.socket = sock;

    sock.addEventListener("open", () => {
      if (this.socket !== sock) return;
      this.startHeartBeat();
      // 连接成功，重置重连次数
      this.reconnectTimes = 0;
      this.setState("open");
      console.log("ws连接成功.");
    });

    sock.addEventListener("close", () => {
      if (this.socket !== sock) return;
      this.closeHeartBeat();
      this.handleReconnect();
      console.log("ws已关闭.");
    });

    sock.addEventListener("error", () => {
      if (this.socket !== sock) return;
      this.dispatchEvent("error");
      this.closeHeartBeat();
      console.log("ws出现错误!");
    });

    sock.addEventListener("message", (ev: MessageEvent<any>) => {
      if (this.socket !== sock) return;
      this.dispatchEvent("message", ev);
    });
  }

  public send(message: string) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(message);
    } else {
      console.log("ws未连接, 无法发送消息!");
    }
  }

  // 用户/业务主动关闭ws连接，不自动重连
  public stop() {
    this.stopSelf = true;
    this.socket?.close();
    this.closeReconnect();
    this.setState("close", {
      cause: "manual",
    });
  }

  // 用户/业务主动关闭ws连接，自动重连
  public stopAndRestart() {
    this.socket?.close();
    this.setState("close", {
      cause: "manual",
    });
  }

  // 用户/业务主动重启ws连接，关闭旧连接，开启新连接
  public restart() {
    this.stopSelf = false;
    this.reconnectTimes = 0;
    this.closeReconnect();
    // 先摘掉字段再关闭旧连接：旧 socket 后续的 close 事件会因身份不匹配被丢弃，
    // 不会在新连接建好之后再排一次重连（幽灵重连）
    const old = this.socket;
    this.socket = undefined;
    old?.close();
    this.openSocket();
  }

  /**
   * 触发ws事件回调
   * @param type 回调类型
   */
  private dispatchEvent(type: WsEvent, payload: any = null) {
    this.listeners[type].forEach((f) => f.call(this, payload));
  }

  /**
   * 开启定时器，定期发送心跳事件，实现保活
   */
  private startHeartBeat() {
    this.closeHeartBeat(); // 保证同一时间只有一个心跳定时器
    this.heartbeatTimer = setInterval(() => {
      if (this.socket) {
        if (this.stopSelf) {
          clearInterval(this.heartbeatTimer);
          return;
        }
        this.socket.send(
          JSON.stringify({
            type: "heartbeat",
            data: {},
          }),
        );
        console.log("成功发送心跳消息！");
      } else {
        console.log("ws未连接, 心跳消息发送失败！");
      }
    }, this.heartbeatInterval);
  }

  /**
   * 停止发送心跳消息
   */
  private closeHeartBeat() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = undefined;
  }

  /**
   * 尝试重新连接
   */
  private handleReconnect() {
    if (this.stopSelf) return;
    this.closeReconnect(); // 保证同一时间只有一个重连定时器
    if (this.reconnectTimes >= this.maxReconnectTimes) {
      this.setState("close", {
        cause: "exhausted",
      });
      return;
    }

    this.reconnectTimes++;
    // 重连间隔指数级增长，但是不超过最大间隔，防止用户等待时间过长
    let interval = Math.min(
      this.reconnectInterval * Math.pow(2, this.reconnectTimes - 1),
      this.maxReconnectInterval,
    );
    // 加抖动：只向下抖动，避免大量客户端在同一时刻重连（惊群）
    // interval 落在 [interval * (1 - jitterRatio), interval]
    interval = Math.round(interval * (1 - Math.random() * this.jitterRatio));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.openSocket();
    }, interval);
    // 更新ws状态
    this.setState("connecting", {
      phase: "reconnect",
      attempt: this.reconnectTimes,
      maxAttempts: this.maxReconnectTimes,
      delay: interval,
    });
    console.log(
      `第 ${this.reconnectTimes} 次重连，抖动后退避 ${interval}ms 后重试`,
    );
  }

  /**
   * 停止重连
   */
  private closeReconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
  }

  // 添加事件回调
  public onopen(callback: Function) {
    this.listeners["open"].push(callback);
  }
  public onclose(callback: Function) {
    this.listeners["close"].push(callback);
  }
  public onerror(callback: Function) {
    this.listeners["error"].push(callback);
  }
  public onmessage(callback: Function) {
    this.listeners["message"].push(callback);
  }
  public onconnecting(callback: Function) {
    this.listeners["connecting"].push(callback);
  }
}

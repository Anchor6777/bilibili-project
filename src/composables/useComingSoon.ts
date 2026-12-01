import { useNotification } from "naive-ui";

/**
 * 统一的"功能开发中"点击提示。
 *
 * 必须在组件 setup 内调用（它依赖 n-notification-provider 的上下文），
 * 不能在模块顶层调用，否则会抛 "No outer <n-notification-provider /> founded"。
 *
 * 用法：
 *   const comingSoon = useComingSoon();
 *   @click="comingSoon('番剧')"
 */
export function useComingSoon() {
  const notification = useNotification();

  // 同一个入口短时间内重复点击只提示一次，避免连点把通知堆满屏幕
  let lastFeature = "";
  let lastAt = 0;

  return (featureName: string) => {
    const now = Date.now();
    if (featureName === lastFeature && now - lastAt < 1500) {
      return;
    }
    lastFeature = featureName;
    lastAt = now;

    notification.info({
      content: `${featureName}功能正在开发中`,
      meta: "敬请期待 (゜-゜)つロ",
      duration: 2200,
      keepAliveOnHover: true,
    });
  };
}

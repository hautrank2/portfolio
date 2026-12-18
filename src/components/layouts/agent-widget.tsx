import Script from "next/script";

/**
 * Chatbot hỏi đáp về chủ portfolio — widget do agent-lab phục vụ (RAG trên
 * `/ai/profile.md`). Script tự gọi API của agent-lab từ trình duyệt khách; đây là
 * ngoại lệ có chủ đích của luật "trang public không fetch", trang vẫn build tĩnh.
 * Thiếu một trong hai biến môi trường thì không render gì.
 */
const WIDGET_URL = process.env.NEXT_PUBLIC_AGENT_WIDGET_URL;
const WIDGET_KEY = process.env.NEXT_PUBLIC_AGENT_WIDGET_KEY;

export const AgentWidget = () => {
  if (!WIDGET_URL || !WIDGET_KEY) return null;

  return (
    <Script
      src={WIDGET_URL}
      data-key={WIDGET_KEY}
      // Theo class `dark` mà next-themes đặt trên <html>, không theo hệ điều hành.
      data-theme="class"
      strategy="lazyOnload"
    />
  );
};

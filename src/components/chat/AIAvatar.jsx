/**
 * Branded AI Avatar component
 * Replaces emoji with professional SVG icon
 */
export default function AIAvatar({ size = 36 }) {
  return (
    <div className="ai-avatar" style={{ width: size, height: size }}>
      <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="18" cy="18" r="18" fill="#1a56db" />
        <path d="M18 8L10 13v10l8 5 8-5V13l-8-5zm0 2.2l5.8 3.6v7.4L18 24.8l-5.8-3.6v-7.4L18 10.2z" fill="white" />
        <circle cx="18" cy="18" r="3" fill="white" />
      </svg>
    </div>
  );
}

interface FadeInWhenVisibleProps {
  children: React.ReactNode;
  /** Giữ để nơi gọi cũ không phải sửa; không còn tác dụng. */
  delay?: number;
  className?: string;
}

/*
 * Design System: không trượt/hiện dần từng section. Bản cũ để nội dung ở opacity 0 tới khi cuộn tới,
 * làm trang trống hoặc mờ khi tab chạy nền, khi in và với trình thu thập của công cụ tìm kiếm.
 */
const FadeInWhenVisible = ({ children, className }: FadeInWhenVisibleProps) => (
  <div className={className}>{children}</div>
);

export default FadeInWhenVisible;


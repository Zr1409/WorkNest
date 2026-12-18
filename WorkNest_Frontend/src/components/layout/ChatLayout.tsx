import { ReactNode, useEffect } from 'react';

interface ChatLayoutProps {
  children: ReactNode;
}

const ChatLayout = ({ children }: ChatLayoutProps): JSX.Element => {
  useEffect(() => {
    let viewportMeta = document.querySelector('meta[name="viewport"]');

    if (!viewportMeta) {
      viewportMeta = document.createElement('meta');
      viewportMeta.setAttribute('name', 'viewport');
      document.head.appendChild(viewportMeta);
    }

    viewportMeta.setAttribute(
      'content',
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
    );

    return () => {
      if (viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0'
        );
      }
    };
  }, []);

  return (
    <main className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground mobile-chat-layout">
      {children}
    </main>
  );
};

export default ChatLayout;

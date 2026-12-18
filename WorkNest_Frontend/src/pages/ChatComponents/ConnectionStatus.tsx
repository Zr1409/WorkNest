import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useMessages } from './MessageContext';
import { useLanguage } from '@/contexts/LanguageContext';

const ConnectionStatus: React.FC = () => {
    const { isConnected, reconnecting } = useMessages();
    const { t } = useLanguage();
    if (isConnected) {
        return null;
    }
    return (
        <Alert
            role="status"
            variant="destructive"
            className="fixed bottom-4 right-4 max-w-[calc(100vw-2rem)] sm:max-w-xs md:max-w-md z-50 flex items-center p-2 sm:p-3"
        >
            {reconnecting ? (
                <>
                    <Wifi className="h-4 w-4 mr-2 animate-pulse flex-shrink-0" />
                    <AlertDescription className="text-xs sm:text-sm">
                        {t('chat.reconnecting')}
                    </AlertDescription>
                </>
            ) : (
                <>
                    <WifiOff className="h-4 w-4 mr-2 flex-shrink-0" />
                    <AlertDescription className="text-xs sm:text-sm">
                        {t('chat.offline')}
                    </AlertDescription>
                </>
            )}
        </Alert>
    );
};

export default ConnectionStatus;
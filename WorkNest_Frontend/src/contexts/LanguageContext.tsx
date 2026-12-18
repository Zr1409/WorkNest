import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { loadExchangeRates, setCurrentLanguage } from '../lib/currency';
import { setActiveTranslations } from '../lib/i18n';
import type { TranslationType } from '../locales/types';

// Vietnamese is the small synchronous fallback; other dictionaries load on demand.
import { vi } from '../locales/vi';

type Language = 'vi' | 'en' | 'ko' | 'ja' | 'zhcn';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: keyof TranslationType) => string;
    /** Tăng mỗi khi tỷ giá được cập nhật, để các component hiển thị giá vẽ lại. */
    ratesVersion: number;
}

const languages: Language[] = ['vi', 'en', 'ko', 'ja', 'zhcn'];

async function loadTranslations(language: Language): Promise<TranslationType> {
    switch (language) {
        case 'en': return (await import('../locales/en')).en;
        case 'ko': return (await import('../locales/ko')).ko;
        case 'ja': return (await import('../locales/ja')).ja;
        case 'zhcn': return (await import('../locales/zhcn')).zhcn;
        default: return vi;
    }
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguage] = useState<Language>(() => {
        if (typeof window !== 'undefined') {
            const savedLanguage = localStorage.getItem('language') as Language;
            const initial = savedLanguage && languages.includes(savedLanguage) ? savedLanguage : 'vi';
            setCurrentLanguage(initial);
            return initial;
        }
        return 'vi';
    });

    const [translations, setTranslations] = useState<TranslationType>(vi);
    const [ratesVersion, setRatesVersion] = useState(0);

    useEffect(() => {
        let active = true;

        loadTranslations(language)
            .then((dictionary) => {
                if (!active) return;
                setTranslations(dictionary);
                setActiveTranslations(dictionary);
            })
            .catch((error: unknown) => {
                console.error(`Could not load ${language} translations:`, error);
            });

        return () => {
            active = false;
        };
    }, [language]);

    useEffect(() => {
        let cancelled = false;
        loadExchangeRates().then((changed) => {
            if (changed && !cancelled) setRatesVersion((v) => v + 1);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const htmlLang: Record<Language, string> = { vi: 'vi', en: 'en', ko: 'ko', ja: 'ja', zhcn: 'zh-CN' };
        document.documentElement.lang = htmlLang[language];
        // Tiêu đề tab mặc định theo ngôn ngữ (trang có <SEO> riêng sẽ ghi đè)
        document.title = translations['meta.siteTitle'] || vi['meta.siteTitle'];
    }, [language, translations]);

    const handleSetLanguage = useCallback((newLanguage: Language) => {
        setCurrentLanguage(newLanguage);
        setLanguage(newLanguage);
        if (typeof window !== 'undefined') {
            localStorage.setItem('language', newLanguage);
        }
    }, []);

    // Giữ cùng một hàm cho tới khi đổi ngôn ngữ: component có thể đưa `t` vào dependency của useEffect an toàn.
    const t = useCallback(
        (key: keyof TranslationType): string =>
            translations[key] || vi[key] || (key as string),
        [translations],
    );

    return (
        <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t, ratesVersion }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}

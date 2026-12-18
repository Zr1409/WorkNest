import React, { useState } from 'react';
import { Tour } from 'antd';
import type { TourProps } from 'antd';
import { useLanguage } from "@/contexts/LanguageContext";

interface SettingsTourProps {
    refs: {
        tabsRef1: React.RefObject<HTMLDivElement>;
        tabsRef: React.RefObject<HTMLDivElement>;
        profileRef: React.RefObject<HTMLButtonElement>;
        experienceRef: React.RefObject<HTMLButtonElement>;
        educationRef: React.RefObject<HTMLButtonElement>;
        portfolioRef: React.RefObject<HTMLButtonElement>;
        securityRef: React.RefObject<HTMLButtonElement>;
    };
    open: boolean;
    setOpen: (open: boolean) => void;
}

const TOUR_KEY = 'settings_tour_completed';

const SettingsTour: React.FC<SettingsTourProps> = ({ refs, open, setOpen }) => {
  const { t } = useLanguage();
    const [showTourButton] = useState<boolean>(true);

    const getTarget = (ref: React.RefObject<HTMLElement>) => {
        return () => ref.current as HTMLElement;
    };

    const handleCloseTour = () => {
        setOpen(false);
        localStorage.setItem(TOUR_KEY, 'true');
    };

    const steps: TourProps['steps'] = [
        {
            title: t("tour.welcome.title"),
            description: t("tour.welcome.desc"),
            target: getTarget(refs.tabsRef1),
        },
        {
            title: t("tour.menu.title"),
            description: t("tour.menu.desc"),
            target: getTarget(refs.tabsRef),
        },
        {
            title: t("tour.profile.title"),
            description: t("tour.profile.desc"),
            target: getTarget(refs.profileRef),
        },
        {
            title: t("tour.experience.title"),
            description: t("tour.experience.desc"),
            target: getTarget(refs.experienceRef),
        },
        {
            title: t("tour.education.title"),
            description: t("tour.education.desc"),
            target: getTarget(refs.educationRef),
        },
        {
            title: t("tour.projects.title"),
            description: t("tour.projects.desc"),
            target: getTarget(refs.portfolioRef),
        },
        {
            title: t("tour.security.title"),
            description: t("tour.security.desc"),
            target: getTarget(refs.securityRef),
        }
    ];

    return (
        <>
            <Tour
                open={open}
                onClose={handleCloseTour}
                steps={steps}
                placement="bottom"
            />
            {showTourButton && (
                <div className="mt-8">
                    <button
                        onClick={() => setOpen(true)}
                        className="text-sm text-primary-text underline underline-offset-4"
                    >
                        {t("tour.show")}
                    </button>
                </div>
            )}
        </>
    );
};

export default SettingsTour;
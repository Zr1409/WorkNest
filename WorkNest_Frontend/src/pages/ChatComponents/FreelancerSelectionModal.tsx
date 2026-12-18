import React, { useState, useEffect, useCallback } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, X, MessageSquare, Star, StarHalf } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { FreelancerForClient } from './chatApiService';
import { useNavigate } from 'react-router-dom';
import chatApiService from './chatApiService';
import { motion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';

interface FreelancerSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    clientId: string | number;
    embedded?: boolean; // Add embedded property
}

const FreelancerSelectionModal: React.FC<FreelancerSelectionModalProps> = ({
    isOpen,
    onClose,
    clientId,
    embedded = false
}) => {
    const { t } = useLanguage();
    const [freelancers, setFreelancers] = useState<FreelancerForClient[]>([]);
    const [filteredFreelancers, setFilteredFreelancers] = useState<FreelancerForClient[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    // Load freelancers when the modal opens
    const loadFreelancers = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await chatApiService.getFreelancersForClient(clientId);
            setFreelancers(data);
            setFilteredFreelancers(data);
        } catch (err) {
            console.error('Failed to load freelancers:', err);
            setError('Failed to load freelancers. Please try again later.');
        } finally {
            setIsLoading(false);
        }
    }, [clientId]);

    useEffect(() => {
        if (isOpen && clientId) {
            void loadFreelancers();
        }
    }, [isOpen, clientId, loadFreelancers]);

    // Filter freelancers when search query changes
    useEffect(() => {
        if (searchQuery.trim() === '') {
            setFilteredFreelancers(freelancers);
        } else {
            const filtered = freelancers.filter(freelancer =>
                freelancer.fullName.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredFreelancers(filtered);
        }
    }, [searchQuery, freelancers]);

    const handleFreelancerSelect = (freelancer: FreelancerForClient) => {
        onClose();
        navigate(`/messaging?contactId=${freelancer.userId}`, { replace: true });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Applied':
                return 'bg-primary/10 text-primary-text ';
            case 'Approved':
                return 'bg-success/10 text-success ';
            case 'Rejected':
                return 'bg-destructive/10 text-destructive ';
            case 'Viewed':
                return 'bg-info/10 text-info ';
            case 'Cancelled':
                return 'bg-muted text-foreground ';
            default:
                return 'bg-muted text-foreground ';
        }
    };

    const renderStarRating = (rating: number) => {
        const roundedRating = Math.round(rating * 2) / 2; // Round to nearest 0.5
        return (
            <div className="flex items-center">
                {[1, 2, 3, 4, 5].map((star) => {
                    if (star <= roundedRating) {
                        // Full star
                        return <Star key={star} aria-hidden="true" className="h-3.5 w-3.5 fill-current text-warning" />;
                    } else if (star - 0.5 === roundedRating) {
                        // Half star
                        return <StarHalf key={star} aria-hidden="true" className="h-3.5 w-3.5 fill-current text-warning" />;
                    } else {
                        // Empty star
                        return <Star key={star} aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />;
                    }
                })}
                <span className="ml-1 text-xs text-muted-foreground">({rating.toFixed(1)})</span>
            </div>
        );
    };

    // Content of the modal
    const FreelancerContent = () => (
        <>
            <div className="relative mb-4">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder={t('chat.flSearch')}
                    aria-label={t('chat.flSearch')}
                    className="pl-9 pr-4"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                    <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            {isLoading ? (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            ) : error ? (
                <div className="text-center py-8 text-destructive">
                    <p>{error}</p>
                    <Button
                        variant="outline"
                        className="mt-4"
                        onClick={loadFreelancers}
                    >
                        {t('chat.retry')}
                    </Button>
                </div>
            ) : filteredFreelancers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                    {searchQuery ? t('chat.flNoMatch') : t('chat.flNone')}
                </div>
            ) : (
                <ScrollArea className={embedded ? "h-[40vh]" : "h-[50vh]"} >
                    <div className="space-y-4">
                        {filteredFreelancers.map((freelancer) => (
                            <motion.div
                                key={freelancer.userId}
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.99 }}
                                className="border rounded-lg p-4 hover:bg-accent cursor-pointer"
                                onClick={() => handleFreelancerSelect(freelancer)}
                            >
                                <div className="flex items-start gap-4">
                                    <Avatar className="h-12 w-12">
                                        <AvatarImage src={freelancer.avatar} alt={freelancer.fullName} />
                                        <AvatarFallback>{freelancer.fullName.slice(0, 2).toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1">
                                        <div className="flex justify-between items-start">
                                            <h3
                                                className="font-semibold cursor-pointer hover:text-primary"
                                                onClick={() => handleFreelancerSelect(freelancer)}
                                            >
                                                {freelancer.fullName}
                                            </h3>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 w-8 p-0 text-primary"
                                                onClick={() => handleFreelancerSelect(freelancer)}
                                            >
                                                <MessageSquare className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        <div className="mt-1">{renderStarRating(freelancer.rating)}</div>
                                        <div className="mt-2">
                                            <p className="text-xs text-muted-foreground mb-1">
                                                {t('chat.flApplied').replace('{count}', String(freelancer.jobs.length))}
                                            </p>
                                            <div className="flex flex-col gap-2">
                                                {freelancer.jobs.slice(0, 3).map((job) => (
                                                    <div
                                                        key={job.id}
                                                        className="flex items-center justify-between border rounded-md p-1 px-2 text-xs hover:bg-accent/50 cursor-pointer"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            window.open(`/client/applicants/${job.id}`, '_blank');
                                                        }}
                                                    >
                                                        <span className="truncate mr-2">{job.title}</span>
                                                        <Badge className={getStatusColor(job.status)}>
                                                            {job.status}
                                                        </Badge>
                                                    </div>
                                                ))}
                                                {freelancer.jobs.length > 3 && (
                                                    <div className="text-center">
                                                        <Badge variant="outline">
                                                            {t('chat.flMoreJobs').replace('{count}', String(freelancer.jobs.length - 3))}
                                                        </Badge>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </ScrollArea>
            )}
        </>
    );

    // If embedded, return only content
    if (embedded) {
        return <FreelancerContent />;
    }

    // Otherwise, wrap in Dialog
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md md:max-w-lg lg:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('chat.flTitle')}</DialogTitle>
                    <DialogDescription>
                        {t('chat.flDesc')}
                    </DialogDescription>
                </DialogHeader>
                <FreelancerContent />
            </DialogContent>
        </Dialog>
    );
};

export default FreelancerSelectionModal;

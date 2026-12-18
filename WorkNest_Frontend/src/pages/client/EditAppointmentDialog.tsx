import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { getCurrentLocale } from "@/lib/currency";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar as CalendarIcon, Loader2, Link as LinkIcon, Clock } from "lucide-react";
import api from "@/api/axiosConfig";
import { notification } from "antd";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

interface AppointmentData {
    id: number;
    clientId: number;
    freelancerJobId: number;
    topic: string;
    description: string;
    startTime: string;
    duration: number;
    link: string;
    type?: "ONLINE" | "OFFLINE";
    name?: string;
    mail?: string;
    phone?: string;
    jobId?: number;
    jobTitle?: string;
}

interface EditAppointmentDialogProps {
    appointment: AppointmentData;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: (updatedAppointment: AppointmentData) => void;
}

const formatDateForVietnamese = (date: Date) => {
    if (!date || isNaN(date.getTime())) {
        console.error("Invalid date provided to formatDateForVietnamese:", date);
        return "";
    }

    try {
        const weekday = new Intl.DateTimeFormat(getCurrentLocale().locale, { weekday: "long" }).format(date);

        const day = date.getDate().toString().padStart(2, '0');
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const year = date.getFullYear();

        return `${weekday}, ${day}/${month}/${year}`;
    } catch (error) {
        console.error("Error formatting date:", error, date);
        return "";
    }
};

const CustomDatePicker = ({ value, onChange, hasError }) => {
    const { t } = useLanguage();
    const [showCalendar, setShowCalendar] = useState(false);
    const calendarRef = useRef<HTMLDivElement>(null);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (calendarRef.current && !calendarRef.current.contains(event.target)) {
                setShowCalendar(false);
            }
        };

        if (showCalendar) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showCalendar]);

        const getDaysInMonth = (year: number, month: number): (Date | null)[] => {
            const date = new Date(year, month, 1);
            const days: (Date | null)[] = [];
            const firstDay = new Date(year, month, 1).getDay();

            for (let i = 0; i < firstDay; i++) {
                days.push(null);
            }

            while (date.getMonth() === month) {
                days.push(new Date(date));
                date.setDate(date.getDate() + 1);
            }

            return days;
        };

        const [currentMonth, setCurrentMonth] = useState(value ? value.getMonth() : new Date().getMonth());
        const [currentYear, setCurrentYear] = useState(value ? value.getFullYear() : new Date().getFullYear());

        useEffect(() => {
            if (value && !isNaN(value.getTime())) {
                setCurrentMonth(value.getMonth());
                setCurrentYear(value.getFullYear());
            }
        }, [value]);

        const days = getDaysInMonth(currentYear, currentMonth);

        const goToPreviousMonth = () => {
            if (currentMonth === 0) {
                setCurrentMonth(11);
                setCurrentYear(currentYear - 1);
            } else {
                setCurrentMonth(currentMonth - 1);
            }
        };

        const goToNextMonth = () => {
            if (currentMonth === 11) {
                setCurrentMonth(0);
                setCurrentYear(currentYear + 1);
            } else {
                setCurrentMonth(currentMonth + 1);
            }
        };

        const getMonthName = (month) => {
            return new Intl.DateTimeFormat(getCurrentLocale().locale, { month: "long" }).format(new Date(2000, month, 1));
        };

        const isToday = (day) => {
            if (!day) return false;
            const today = new Date();
            return day.getDate() === today.getDate() &&
                day.getMonth() === today.getMonth() &&
                day.getFullYear() === today.getFullYear();
        };

        const isSelected = (day) => {
            if (!day || !value || isNaN(value.getTime())) return false;
            return day.getDate() === value.getDate() &&
                day.getMonth() === value.getMonth() &&
                day.getFullYear() === value.getFullYear();
        };

        const isDisabled = (day) => {
            if (!day) return true;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return day < today;
        };

        const handleSelectDay = (day) => {
            if (!day || isDisabled(day)) return;

            const newDate = new Date(day);

            if (value && !isNaN(value.getTime())) {
                newDate.setHours(value.getHours(), value.getMinutes(), 0, 0);
            } else {
                newDate.setHours(8, 0, 0, 0);
            }

            onChange(newDate);
            setShowCalendar(false);
        };

        return (
            <div className="relative w-full" ref={calendarRef}>
                <button
                    type="button"
                    className={cn(
                        "w-full px-4 py-2 flex items-center justify-between border rounded-md text-left",
                        hasError ? "border-destructive" : "border-input",
                        "hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
                    )}
                    onClick={() => setShowCalendar(!showCalendar)}
                >
                    <div className="flex items-center">
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground dark:text-white" />
                        {value && !isNaN(value.getTime()) ? (
                            <span>{formatDateForVietnamese(value)}</span>
                        ) : (
                            <span className={hasError ? "text-destructive" : "text-muted-foreground"}>
                                {t("appt.chooseDate")}
                            </span>
                        )}
                    </div>
                    <div className="flex-shrink-0">
                        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </div>
                </button>

                {showCalendar && (
                    <div className="absolute z-50 mt-1 w-full bg-popover border border-border rounded-md shadow-lg p-3">
                        <div className="flex justify-between items-center mb-2">
                            <button
                                type="button"
                                className="p-1 hover:bg-accent rounded-full"
                                onClick={goToPreviousMonth}
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </button>
                            <div className="font-medium">
                                {getMonthName(currentMonth)} {currentYear}
                            </div>
                            <button
                                type="button"
                                className="p-1 hover:bg-accent rounded-full"
                                onClick={goToNextMonth}
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M6 12L10 8L6 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </button>
                        </div>

                        <div className="grid grid-cols-7 mb-1">
                            {Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(getCurrentLocale().locale, { weekday: "short" }).format(new Date(2024, 0, 7 + i))).map((day, index) => (
                                <div key={index} className="text-center text-xs font-medium text-white py-1">
                                    {day}
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                            {days.map((day, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    disabled={!day || isDisabled(day)}
                                    className={cn(
                                        "h-8 w-full flex items-center justify-center rounded",
                                        !day ? "text-muted-foreground" : "text-muted-foreground",
                                        isDisabled(day) && day ? "text-muted-foreground cursor-not-allowed" : "",
                                        isToday(day) ? "border border-primary/40" : "",
                                        isSelected(day) ? "bg-primary text-white hover:bg-primary/90" : "hover:bg-primary/10",
                                        "focus:outline-none transition-colors"
                                    )}
                                    onClick={() => handleSelectDay(day)}
                                >
                                    {day ? day.getDate() : ""}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };


    const EditAppointmentDialog = ({
        appointment,
        open,
        onOpenChange,
        onSuccess
    }: EditAppointmentDialogProps) => {
        const { t } = useLanguage();
        const [loading, setLoading] = useState(false);
        const [dateError, setDateError] = useState(false);
        const [form, setForm] = useState({
            topic: "",
            description: "",
            startTime: null as Date | null,
            duration: "",
            link: "",
            type: "ONLINE" as "ONLINE" | "OFFLINE",
        });

        // Load appointment data when dialog opens
        useEffect(() => {
            if (appointment && open) {
                try {
                    let startTimeDate: Date | null = null;

                    if (appointment.startTime) {
                        startTimeDate = new Date(appointment.startTime);

                        if (isNaN(startTimeDate.getTime())) {
                            console.error("Invalid date:", appointment.startTime);
                            startTimeDate = new Date();
                        }
                    }

                    setForm({
                        topic: appointment.topic || "",
                        description: appointment.description || "",
                        startTime: startTimeDate,
                        duration: appointment.duration?.toString() || "30",
                        link: appointment.link || "",
                        type: appointment.type || "ONLINE",
                    });
                    setDateError(false);

                } catch (error) {
                    console.error("Error setting appointment data:", error);
                    setForm({
                        topic: appointment.topic || "",
                        description: appointment.description || "",
                        startTime: new Date(),
                        duration: "30",
                        link: "",
                        type: appointment.type || "ONLINE",
                    });
                }
            }
        }, [appointment, open]);

        // Handle form changes
        const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const { name, value } = e.target;
            setForm((prev) => ({
                ...prev,
                [name]: value,
            }));
        };

        // Handle date change
        const handleDateChange = (date: Date | null) => {
            if (!date) {
                setDateError(true);
                return;
            }

            // Preserve the current time when changing the date
            if (form.startTime) {
                date.setHours(
                    form.startTime.getHours(),
                    form.startTime.getMinutes(),
                    0,
                    0
                );
            }

            setDateError(false);
            setForm((prev) => ({
                ...prev,
                startTime: date,
            }));
        };

        // Time selector component
        const CustomTimeSelector = () => {
            // Get current hours and minutes
            const hours = form.startTime ? form.startTime.getHours() : 8;
            const minutes = form.startTime ? form.startTime.getMinutes() : 0;

            // Create options for hours (0-23)
            const hourOptions = Array.from({ length: 24 }, (_, i) => i);

            // Create options for minutes (0, 5, 10, 15, etc)
            const minuteOptions = Array.from({ length: 12 }, (_, i) => i * 5);
            // Add current minute if not in list
            if (!minuteOptions.includes(minutes) && minutes > 0) {
                const sortedOptions = [...minuteOptions, minutes].sort((a, b) => a - b);
                // Use the sorted options only if the custom minute isn't already in the list
                if (!minuteOptions.includes(minutes)) {
                    minuteOptions.length = 0;
                    minuteOptions.push(...sortedOptions);
                }
            }

            // Handle hour change
            const handleHourChange = (e) => {
                const newHour = parseInt(e.target.value, 10);
                if (!form.startTime) {
                    const newDate = new Date();
                    newDate.setHours(newHour, minutes, 0, 0);
                    setForm(prev => ({
                        ...prev,
                        startTime: newDate
                    }));
                    setDateError(false);
                    return;
                }

                const newDate = new Date(form.startTime);
                newDate.setHours(newHour);

                setForm(prev => ({
                    ...prev,
                    startTime: newDate
                }));
            };

            // Handle minute change
            const handleMinuteChange = (e) => {
                const newMinute = parseInt(e.target.value, 10);
                if (!form.startTime) {
                    const newDate = new Date();
                    newDate.setHours(hours, newMinute, 0, 0);
                    setForm(prev => ({
                        ...prev,
                        startTime: newDate
                    }));
                    setDateError(false);
                    return;
                }

                const newDate = new Date(form.startTime);
                newDate.setMinutes(newMinute);

                setForm(prev => ({
                    ...prev,
                    startTime: newDate
                }));
            };

            return (
                <div className="flex space-x-2 items-center">
                    <div className="flex items-center">
                        <Clock className="mr-2 h-4 w-4 text-muted-foreground dark:text-white" />
                    </div>

                    <select
                        value={hours}
                        onChange={handleHourChange}
                        className="rounded border border-input p-2 hover:bg-accent bg-muted "
                    >
                        {hourOptions.map(h => (
                            <option className="" key={`hour-${h}`} value={h}>
                                {h.toString().padStart(2, '0')}
                            </option>
                        ))}
                    </select>

                    <span className="text-muted-foreground">:</span>

                    <select
                        value={minutes}
                        onChange={handleMinuteChange}
                        className="rounded border border-input p-2 hover:bg-accent bg-muted "
                    >
                        {minuteOptions.map(m => (
                            <option className="" key={`minute-${m}`} value={m}>
                                {m.toString().padStart(2, '0')}
                            </option>
                        ))}
                    </select>
                </div>
            );
        };

        // Handle form submission
        const handleSubmit = async (e: React.FormEvent) => {
            e.preventDefault();

            // Check if date is selected
            if (!form.startTime) {
                setDateError(true);
                notification.error({
                    message: t("common.missingInfo"),
                    description: t("appt.needDateTime"),
                    placement: 'topRight'
                });
                return;
            }
            // Kiểm tra ngày giờ đã chọn phải sau thời điểm hiện tại
            const now = new Date();
            if (form.startTime <= now) {
                notification.error({
                    message: t("appt.scheduleError"),
                    description: t("appt.pastTime"),
                });
                return;
            }

            setLoading(true);

            try {
                // Make sure startTime is a valid Date
                if (!form.startTime || isNaN(form.startTime.getTime())) {
                    throw new Error("Invalid date");
                }


                const data = {
                    ...form,
                    clientId: appointment.clientId,
                    freelancerJobId: appointment.freelancerJobId,
                    startTime: form.startTime.toLocaleString('sv-SE').replace(' ', 'T'),
                    //toISOString(), // Convert to ISO format
                    duration: parseInt(form.duration, 10),
                    type: form.type,
                };


                const response = await api.put(`/v1/appointments/${appointment.id}`, data);

                notification.success({
                    message: t("common.success"),
                    description: t("appt.updated"),
                    placement: 'topRight'
                });

                onSuccess(response.data);
                onOpenChange(false);
            } catch (error) {
                console.error("Error updating appointment:", error);

                // Show detailed error
                let errorMessage = t("appt.updateError");
                    if (error instanceof Error && error.message === "Invalid date") {
                        errorMessage = t("appt.invalidDate");
                    }

                    notification.error({
                        message: t("common.error"),
                        description: errorMessage,
                        placement: 'topRight'
                    });
                } finally {
                    setLoading(false);
                }
            };

            // Check if URL is valid
            const isValidUrl = (url: string) => {
                if (!url) return true; // Empty is OK
                try {
                    new URL(url);
                    return true;
                } catch {
                    return false;
                }
            };

            return (
                <Dialog open={open} onOpenChange={onOpenChange}>
                    <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                            <DialogTitle>{t("appt.editTitle")}</DialogTitle>
                        </DialogHeader>

                        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                            <div className="grid grid-cols-5 items-center gap-4">
                                <Label htmlFor="topic" className="ms-4 text-left">
                                    {t("appt.topic")} <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="topic"
                                    name="topic"
                                    value={form.topic}
                                    onChange={handleChange}
                                    className="col-span-4"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-5 items-start gap-4">
                                <Label htmlFor="description" className="ms-4 text-left pt-2">
                                    {t("appt.description")}
                                </Label>
                                <Textarea
                                    id="description"
                                    name="description"
                                    value={form.description}
                                    onChange={handleChange}
                                    className="col-span-4 min-h-[80px]"
                                    rows={3}
                                    placeholder={t("appt.descriptionPh")}
                                />
                            </div>
                            <div className="flex items-center gap-4 ms-4">
                                <label className="text-sm font-medium min-w-max">{t("appt.type")}</label>
                                <Select
                                    value={form.type}
                                    onValueChange={(value) =>
                                        setForm((prev) => ({ ...prev, type: value as "ONLINE" | "OFFLINE" }))
                                    }
                                >
                                    <SelectTrigger className="w-full hover:bg-accent">
                                        <SelectValue placeholder={t("appt.chooseType")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ONLINE">{t("appt.online")}</SelectItem>
                                        <SelectItem value="OFFLINE">{t("appt.offline")}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>


                            <div className="bg-muted p-4 rounded-lg border">
                                <h3 className="text-sm font-medium mb-3">{t("appt.timeTitle")}</h3>

                                <div className="grid grid-cols-4 items-center gap-4 mb-3">
                                    <Label className="ms-4 text-left">
                                        {t("appt.date")} <span className="text-destructive">*</span>
                                    </Label>
                                    <div className="col-span-3">
                                        <CustomDatePicker
                                            value={form.startTime}
                                            onChange={handleDateChange}
                                            hasError={dateError}
                                        />
                                        {dateError && (
                                            <p className="text-destructive text-xs mt-1">
                                                {t("appt.pleaseChooseDate")}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label className="ms-4 text-left">
                                        {t("appt.time")} <span className="text-destructive">*</span>
                                    </Label>
                                    <div className="col-span-3 dark:bg-black-500">
                                        <CustomTimeSelector />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-muted p-4 rounded-lg border">
                                <h3 className="text-sm font-medium mb-3">{t("appt.detailsTitle")}</h3>

                                <div className="grid grid-cols-4 items-center gap-4 mb-3">
                                    <Label htmlFor="duration" className="text-right">
                                        {t("appt.duration")} <span className="text-destructive">*</span>
                                    </Label>
                                    <Select
                                        value={form.duration}
                                        onValueChange={(value) =>
                                            setForm((prev) => ({ ...prev, duration: value }))
                                        }
                                        required
                                    >
                                        <SelectTrigger className="col-span-3 hover:bg-accent">
                                            <SelectValue placeholder={t("appt.chooseDuration")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="15">{t("appt.minutes").replace("{count}", "15")}</SelectItem>
                                            <SelectItem value="30">{t("appt.minutes").replace("{count}", "30")}</SelectItem>
                                            <SelectItem value="45">{t("appt.minutes").replace("{count}", "45")}</SelectItem>
                                            <SelectItem value="60">{t("appt.minutes").replace("{count}", "60")}</SelectItem>
                                            <SelectItem value="90">{t("appt.minutes").replace("{count}", "90")}</SelectItem>
                                            <SelectItem value="120">{t("appt.minutes").replace("{count}", "120")}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {form.type === "ONLINE" && (
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="link" className="text-right">
                                            {t("appt.link")}
                                        </Label>
                                        <div className="col-span-3 relative">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                                <LinkIcon className="h-4 w-4 text-muted-foreground dark:text-white" />
                                            </div>
                                            <Input
                                                id="link"
                                                name="link"
                                                value={form.link}
                                                onChange={handleChange}
                                                placeholder="https://meet.google.com/..."
                                                className="pl-10"
                                                aria-invalid={!isValidUrl(form.link)}
                                            />
                                            {form.link && !isValidUrl(form.link) && (
                                                <p className="text-destructive text-xs mt-1">
                                                    {t("appt.invalidUrl")}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                            </div>

                            <DialogFooter className="pt-2">
                                <DialogClose asChild>
                                    <Button type="button" variant="outline" className="border-primary-300">
                                        {t("common.cancel")}
                                    </Button>
                                </DialogClose>
                                <Button
                                    className="hover:bg-primary-700"
                                    type="submit"
                                    disabled={Boolean(loading || !form.topic || dateError || (form.link && !isValidUrl(form.link)))}
                                >
                                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    {t("postJob.update")}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            );
        };

        export default EditAppointmentDialog;

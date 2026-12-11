import React from "react";

// Tinted KPI card used across the courier vendor pages (see the courier design pack).
export const KPI_TONES = {
    blue: { surface: "bg-[#EEF4FF] border-[#D5E3FB]", iconWrap: "bg-[#D9E6FF] text-[#1D4FD8]" },
    green: { surface: "bg-[#EDFAF2] border-[#CDEFDB]", iconWrap: "bg-[#D2F3E0] text-[#15803D]" },
    amber: { surface: "bg-[#FFF8EC] border-[#FBE7C2]", iconWrap: "bg-[#FFEBC8] text-[#B45309]" },
    red: { surface: "bg-[#FFF1F1] border-[#FAD4D4]", iconWrap: "bg-[#FDDADA] text-[#B91C1C]" },
    purple: { surface: "bg-[#F1EEFF] border-[#E1DAFB]", iconWrap: "bg-[#E4DCFF] text-[#5B3FC4]" },
    cyan: { surface: "bg-[#EAF8FD] border-[#CDEBF6]", iconWrap: "bg-[#CFEEF9] text-[#0E7490]" },
    orange: { surface: "bg-[#FFF4EA] border-[#FBDDBF]", iconWrap: "bg-[#FDE2C4] text-[#C2410C]" },
    slate: { surface: "bg-[#F5F7FA] border-[#E5E7EB]", iconWrap: "bg-[#E5E7EB] text-[#4B5563]" },
};

const KpiCard = ({ label, value, icon: Icon, tone = "blue", sub }) => {
    const style = KPI_TONES[tone] || KPI_TONES.blue;

    return (
        <div className={`rounded-[14px] border px-4 py-3.5 ${style.surface}`}>
            <div className="flex items-center gap-3">
                {Icon && (
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${style.iconWrap}`}>
                        <Icon size={19} />
                    </span>
                )}
                <div className="min-w-0">
                    <p className="text-[12px] text-[#4B5563] font-[600] leading-tight">{label}</p>
                    <p className="text-[26px] leading-none font-[700] mt-1.5 text-[#111827]">{value}</p>
                    {sub ? <p className="text-[11px] text-[#4B5563] mt-1">{sub}</p> : null}
                </div>
            </div>
        </div>
    );
};

export default KpiCard;

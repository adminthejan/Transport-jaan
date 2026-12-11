import React, { useState, useEffect } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import miniArrow from "../../../../../assets/financial/expenses/miniArrow.svg";

const data = [
    { name: "Vehicle Maintenance", value: 3000, percent: 65, color: "#344B8E" },
    { name: "Hired", value: 2500, percent: 25, color: "#3DD0FF" },
    { name: "Pending", value: 2000, percent: 30, color: "#0955AC" },
    { name: "Cancelled", value: 500, percent: 30, color: "#8CA9E6" },
];

const total = data.reduce((sum, item) => sum + item.value, 0);

const ExpensesPieChart = () => {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    return (
        <div className="flex flex-col items-center justify-center w-full h-full">
            {isMobile ? (
                <div className="flex flex-col w-full gap-4 px-4">
                    <div className="flex flex-col items-center justify-center w-full mb-4">
                        <div className="text-[14px] font-[500] text-[#595959] xl:w-[114px] xl:h-[33px] gap-3 bg-[#D9D9D94F] flex justify-center items-center rounded-[6px] px-3 py-1 mb-3">
                            This Week
                            <img src={miniArrow} />
                        </div>
                        <div className="text-[12px] font-[500] text-[#595959]">
                            Total Expenses
                        </div>
                        <div className="text-[24px] font-[700] text-[#000000] w-full text-center pr-2 leading-tight">
                            ${total.toLocaleString()}
                        </div>
                    </div>
                    <div className="w-full h-[0.8px] bg-[#00000080] mb-4" />
                    {data.map((item, idx) => (
                        <div
                            key={item.name}
                            className="bg-[#D8E4F2] rounded-[10px] p-4 shadow-md flex flex-row items-center justify-between"
                        >
                            <div className="flex flex-row items-center">
                                <span
                                    className="w-[32px] h-[20px] rounded-[4px] mr-3 flex items-center justify-center"
                                    style={{ backgroundColor: item.color }}
                                >
                                    <span className="text-[10px] font-[700] text-[#FFFFFF]">
                                        {item.percent}%
                                    </span>
                                </span>
                                <span className="text-[14px] font-[600] text-[#595959]">
                                    {item.name}
                                </span>
                            </div>
                            <span className="text-[13px] font-[600] text-[#000000]">
                                ${item.value.toLocaleString()}
                            </span>
                        </div>
                    ))}
                </div>
            ) : (
                <>
                    <div className="flex flex-col md:flex-row items-center justify-center w-full mb-2">
                        <ResponsiveContainer width="100%" height={140}>
                            <PieChart>
                                <Pie
                                    data={data}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={45}
                                    outerRadius={65}
                                    paddingAngle={0}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {data.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="mt-4 md:mt-0">
                            <div className="flex flex-col items-center justify-center w-full px-5">
                                <div className="text-[14px] font-[500] text-[#595959] w-[114px] h-[33px] gap-3 bg-[#D9D9D94F] flex justify-center items-center rounded-[6px] px-3 py-1">
                                    This Week
                                    <img src={miniArrow} />
                                </div>
                                <div className="text-[14px] font-[500] text-[#595959]">
                                    Total Expenses
                                </div>

                                <div className="text-[26px] font-[700] text-[#000000] w-full text-center pr-2 leading-tight">
                                    ${total.toLocaleString()}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="min-w-[257px] w-full h-[0.8px] bg-[#00000080] mt-10" />
                    <div className="flex flex-col w-full mt-4">
                        {data.map((item, idx) => (
                            <div
                                className={`flex flex-row items-center justify-between w-full px-2 py-1 ${
                                    idx !== data.length - 1 ? "mb-1" : ""
                                }`}
                                key={item.name + "-row"}
                            >
                                <div className="flex flex-row items-center">
                                    <span
                                        className="w-[32px] h-[20px] rounded-[4px] mr-3 flex items-center justify-center"
                                        style={{ backgroundColor: item.color }}
                                    >
                                        <span className="text-[10px] font-[700] text-[#FFFFFF]">
                                            {item.percent}%
                                        </span>
                                    </span>
                                    <span className="text-[16px] font-[600] text-[#595959]">
                                        {item.name}
                                    </span>
                                </div>
                                <span className="text-[15px] font-[600] text-[#000000]">
                                    ${item.value.toLocaleString()}
                                </span>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default ExpensesPieChart;

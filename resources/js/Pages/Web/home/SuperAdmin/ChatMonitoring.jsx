import React from "react";
import { Head, Link, router } from "@inertiajs/react";
import SideMenu from "../../components/SuperAdmin/Dashboard1/SideMenu";

const KINDS = { links: "Link", phones: "Phone", locations: "Location" };
const selectClass = "rounded-lg border-0 bg-[#0B1739] text-white text-[13px] py-2 pl-3 pr-8";

/** Contact details shared in client <-> service provider chats. */
const ChatMonitoring = ({ messages, vendors, filters }) => {
    const apply = (key, value) =>
        router.get("/superadmin/chat-monitoring", { ...filters, [key]: value || undefined }, { preserveState: true, replace: true });

    const select = (key, label, options) => (
        <select aria-label={label} className={selectClass} value={filters[key] || ""} onChange={(e) => apply(key, e.target.value)}>
            <option value="">{label}</option>
            {options.map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
            ))}
        </select>
    );

    return (
        <>
            <Head title="Chat Monitoring" />
            <div className="flex flex-row bg-[#081028] min-h-screen poppins">
                <div className="sm:w-full md:w-auto lg:w-auto">
                    <SideMenu />
                </div>

                <div className="flex flex-col w-full min-w-0 px-12 py-8">
                    <h1 className="text-white text-[24px] mb-1">Chat Monitoring</h1>
                    <p className="text-[#AEB9E1] text-[14px] mb-5">
                        Links, phone numbers and locations shared between clients and service providers. Detection is automatic.
                    </p>

                    <div className="mb-4 flex flex-wrap gap-3">
                        {select("vendor", "All service providers", vendors.map((v) => [v.id, v.name]))}
                        {select("sender", "Sent by anyone", [["vendor", "Sent by service provider"], ["client", "Sent by client"]])}
                        {select("kind", "All types", Object.entries(KINDS))}
                    </div>

                    <div className="overflow-x-auto rounded-2xl bg-white">
                        <table className="w-full min-w-[900px] text-left text-[13px] text-slate-700">
                            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                                <tr>
                                    {["Date", "Service provider", "Client", "Sent by", "Shared", "Message"].map((h) => (
                                        <th key={h} scope="col" className="px-4 py-3">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {messages.data.map((m) => (
                                    <tr key={m.id} className="align-top">
                                        <td className="px-4 py-3 whitespace-nowrap">{new Date(m.at).toLocaleString()}</td>
                                        <td className="px-4 py-3 font-semibold">
                                            {m.vendor}
                                            {m.about && <p className="text-[11px] font-normal text-slate-500">{m.about}</p>}
                                        </td>
                                        <td className="px-4 py-3">{m.client}</td>
                                        <td className="px-4 py-3">
                                            {m.sender}
                                            <p className="text-[11px] text-slate-500">{m.side === "vendor" ? "Service provider" : "Client"}</p>
                                        </td>
                                        <td className="px-4 py-3 max-w-[260px]">
                                            {Object.entries(KINDS).flatMap(([key, label]) =>
                                                (m.detected?.[key] || []).map((value) => (
                                                    // Shown as text on purpose: staff should not open unknown links by accident.
                                                    <p key={key + value} className="break-all">
                                                        <span className="mr-1 rounded bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-700">{label}</span>
                                                        {value}
                                                    </p>
                                                ))
                                            )}
                                        </td>
                                        <td className="px-4 py-3 max-w-[320px] whitespace-pre-wrap break-words">{m.body}</td>
                                    </tr>
                                ))}
                                {messages.data.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-12 text-center text-slate-500">Nothing has been detected for these filters.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-4 flex items-center gap-4 text-[13px] text-[#AEB9E1]">
                        {messages.prev_page_url && <Link href={messages.prev_page_url} className="text-white">Previous</Link>}
                        <span>Page {messages.current_page} of {messages.last_page} ({messages.total} messages)</span>
                        {messages.next_page_url && <Link href={messages.next_page_url} className="text-white">Next</Link>}
                    </div>
                </div>
            </div>
        </>
    );
};

export default ChatMonitoring;

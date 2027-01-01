import { Fragment } from "react";
import { ArrowUpRight, CalendarPlus, CalendarClock, ChevronDown, Clock3, Link as LinkIcon, Mail, MessagesSquare, Pencil, Phone, Plus, Search, SlidersHorizontal, Trash2, Users2 } from "lucide-react";

import { EmptyState } from "./SharedViews";
import { ContactMeetingFilter, ContactSort, TrafficLight, daysPast, downloadICS, formatDate, isPast, openGoogleCalendar } from "./WorkspaceModel";
import { mailtoHref, outreachMessage, outreachSubject, whatsappHref } from "@/lib/outreach-links";
import type { WorkspaceProps } from "./useWorkspace";

type NetworkingProps = WorkspaceProps<
  | "activeView"
  | "contactHealthFilter"
  | "contactMeetingFilter"
  | "contactQuery"
  | "contacts"
  | "contactSort"
  | "copy"
  | "deleteContact"
  | "expandedContactId"
  | "language"
  | "networkingFocus"
  | "openEditContact"
  | "openNewContact"
  | "openOutreachForContact"
  | "setContactHealthFilter"
  | "setContactMeetingFilter"
  | "setContactQuery"
  | "setContacts"
  | "setContactSort"
  | "setExpandedContactId"
  | "setNotice"
  | "userProfile"
  | "setShowContactFilters"
  | "showContactFilters"
  | "visibleContacts"
>;

export function Networking({ workspace }: NetworkingProps) {
  const {
    activeView,
    contactHealthFilter,
    contactMeetingFilter,
    contactQuery,
    contacts,
    contactSort,
    copy,
    deleteContact,
    expandedContactId,
    language,
    networkingFocus,
    openEditContact,
    openNewContact,
    openOutreachForContact,
    setContactHealthFilter,
    setContactMeetingFilter,
    setContactQuery,
    setContacts,
    setContactSort,
    setExpandedContactId,
    setNotice,
    userProfile,
    setShowContactFilters,
    showContactFilters,
    visibleContacts,
  } = workspace;
  return (
    <section className={`calm-view panel ${activeView !== "networking" ? "calm-view-hidden" : ""}`} id="networking">
          <div className="section-heading">
            <div><p className="eyebrow text-teal-700">{copy.networking}</p><h2 className="section-title">{copy.networkingTitle}</h2><p className="mt-2 text-sm text-slate-400">{language === "he" ? "ראו עם מי כדאי לדבר עכשיו ומה הצעד הבא." : "See who to talk to now and what to do next."}</p></div>
            <button className="primary-button bg-teal-700 hover:bg-teal-700" onClick={openNewContact} type="button"><Plus className="h-4 w-4" /> {copy.addContact}</button>
          </div>
          {networkingFocus.length > 0 && <section className="applications-focus-strip networking-focus" aria-label={language === "he" ? "הקשרים החשובים עכשיו" : "Networking focus"}>
            <header><span>{language === "he" ? "מיקוד עכשיו" : "Focus now"}</span><strong>{language === "he" ? "עד שלושה קשרים שכדאי לקדם" : "Up to three relationships worth moving forward"}</strong></header>
            <div>{networkingFocus.map((item, index) => <button key={item.contact.id} onClick={() => item.intent === "message" ? openOutreachForContact(item.contact) : openEditContact(item.contact)} type="button"><span>{String(index + 1).padStart(2, "0")}</span><span><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowUpRight className="h-4 w-4" /></button>)}</div>
          </section>}
          <div className={`application-toolbar networking-table-toolbar ${showContactFilters ? "mobile-filters-expanded" : ""}`} aria-label={language === "he" ? "סינון ומיון אנשי קשר" : "Filter and sort contacts"}>
            <label className="application-search"><Search className="h-4 w-4" /><span className="sr-only">{language === "he" ? "חיפוש אנשי קשר" : "Search contacts"}</span><input aria-label={language === "he" ? "חיפוש אנשי קשר" : "Search contacts"} onChange={(event) => setContactQuery(event.target.value)} placeholder={language === "he" ? "חיפוש לפי שם, חברה, תפקיד או פעולה…" : "Search name, company, role or next action…"} type="search" value={contactQuery} /></label>
            <button aria-expanded={showContactFilters} className="mobile-filter-toggle" onClick={() => setShowContactFilters((current) => !current)} type="button"><SlidersHorizontal className="h-4 w-4" />{language === "he" ? "סינון ומיון" : "Filter & sort"}<ChevronDown className={`h-4 w-4 transition ${showContactFilters ? "rotate-180" : ""}`} /></button>
            <select aria-label={language === "he" ? "סינון לפי מצב קשר" : "Filter by relationship health"} className="application-filter" onChange={(event) => setContactHealthFilter(event.target.value as "all" | TrafficLight)} value={contactHealthFilter}>
              <option value="all">{language === "he" ? "כל המצבים" : "All signals"}</option>
              <option value="green">{language === "he" ? "מתקדם" : "Progressing"}</option>
              <option value="yellow">{language === "he" ? "ממתין" : "Waiting"}</option>
              <option value="red">{language === "he" ? "דורש טיפול" : "Needs attention"}</option>
              <option value="none">{language === "he" ? "ללא סטטוס" : "No signal"}</option>
            </select>
            <select aria-label={language === "he" ? "סינון פגישות נטוורקינג" : "Filter networking meetings"} className="application-filter" onChange={(event) => setContactMeetingFilter(event.target.value as ContactMeetingFilter)} value={contactMeetingFilter}>
              <option value="all">{language === "he" ? "כל הפגישות" : "All meetings"}</option>
              <option value="upcoming">{language === "he" ? "פגישות קרובות" : "Upcoming"}</option>
              <option value="past">{language === "he" ? "פגישות שהתקיימו" : "Past"}</option>
              <option value="unscheduled">{language === "he" ? "ללא פגישה" : "Unscheduled"}</option>
            </select>
            <label className="application-sort-control"><span>{language === "he" ? "מיון לפי" : "Sort by"}</span><select aria-label={language === "he" ? "מיון אנשי קשר" : "Sort contacts"} className="application-filter" onChange={(event) => setContactSort(event.target.value as ContactSort)} value={contactSort}>
              <option value="next-action">{language === "he" ? "מיון: הפעולה הקרובה" : "Sort: Next action"}</option>
              <option value="meeting-soonest">{language === "he" ? "מיון: הפגישה הקרובה" : "Sort: Meeting soonest"}</option>
              <option value="recent-contact">{language === "he" ? "מיון: קשר אחרון" : "Sort: Last contacted"}</option>
              <option value="name-az">{language === "he" ? "מיון: שם א–ת" : "Sort: Name A–Z"}</option>
              <option value="company-az">{language === "he" ? "מיון: חברה א–ת" : "Sort: Company A–Z"}</option>
              <option value="health">{language === "he" ? "מיון: דורש טיפול" : "Sort: Needs attention"}</option>
            </select></label>
            <span className="application-results-count">{language === "he" ? `${visibleContacts.length} מתוך ${contacts.length}` : `${visibleContacts.length} of ${contacts.length}`}</span>
          </div>
          {contacts.length === 0 ? (
            <div className="mt-5"><EmptyState icon={<Users2 className="h-6 w-6" />} title={language === "he" ? "עדיין אין אנשי קשר" : "No contacts yet"} text={language === "he" ? "הוסיפו אדם שחשוב לכם לשמור איתו על קשר מקצועי." : "Add someone you want to keep in touch with."} action={copy.addContact} onAction={openNewContact} art={{ src: "/carvio-networking-conversation-v1.jpg", alt: language === "he" ? "איור של שיחה מקצועית וחמה" : "Illustration of a warm professional conversation" }} /></div>
          ) : visibleContacts.length === 0 ? (
            <div className="application-no-results">
              <Search className="h-5 w-5" />
              <div><p className="font-semibold">{language === "he" ? "לא נמצאו אנשי קשר" : "No matching contacts"}</p><p>{language === "he" ? "נסו לשנות את החיפוש או הסינון." : "Try changing the search or filters."}</p></div>
              <button className="text-button" onClick={() => { setContactQuery(""); setContactHealthFilter("all"); setContactMeetingFilter("all"); }} type="button">{language === "he" ? "ניקוי סינון" : "Clear filters"}</button>
            </div>
          ) : (
            <>
            <div className="mobile-record-list">
              {visibleContacts.map((contact) => {
                const isExpanded = expandedContactId === contact.id;
                return <article className="mobile-record-card mobile-contact-card" key={contact.id}>
                  <div className="mobile-record-head"><span className="networking-avatar">{contact.name.slice(0, 1).toUpperCase()}</span><div><strong>{contact.name}</strong><small>{contact.role || contact.relationship || (language === "he" ? "קשר מקצועי" : "Professional contact")}{contact.company ? ` · ${contact.company}` : ""}</small></div><span className={`mobile-signal mobile-signal-${contact.trafficLight}`} /></div>
                  <p className="mobile-record-next"><small>{language === "he" ? "הפעולה הבאה" : "Next move"}</small><strong>{contact.nextAction || (language === "he" ? "לא הוגדרה" : "Not set")}</strong></p>
                  <div className="mobile-record-meta"><span>{contact.nextActionDue ? `⏱ ${formatDate(language, contact.nextActionDue)}` : contact.nextAction ? <button className="text-button" onClick={() => openEditContact(contact, true)} type="button">{language === "he" ? "קביעת תאריך יעד" : "Set follow-up date"}</button> : (language === "he" ? "ללא מועד" : "No date")}</span>{contact.eventDateTime && <span>📅 {formatDate(language, contact.eventDateTime, true)}</span>}</div>
                  {isExpanded && <div className="mobile-record-details"><span>{contact.email || contact.phone || "—"}</span><p>{contact.notes || (language === "he" ? "אין הערות" : "No notes")}</p></div>}
                  <div className="mobile-record-actions"><button onClick={() => openOutreachForContact(contact)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "הודעה" : "Message"}</button><button onClick={() => openEditContact(contact)} type="button"><Pencil className="h-4 w-4" />{contact.nextAction ? (language === "he" ? "עריכה" : "Edit") : (language === "he" ? "הגדרת צעד הבא" : "Set next move")}</button>{contact.eventDateTime && <button onClick={() => downloadICS(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company)} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "יומן" : "Calendar"}</button>}<button aria-expanded={isExpanded} onClick={() => setExpandedContactId(isExpanded ? null : contact.id)} type="button">{language === "he" ? "פרטים" : "Details"}<ChevronDown className={`h-4 w-4 transition ${isExpanded ? "rotate-180" : ""}`} /></button></div>
                </article>;
              })}
            </div>
            <div className="application-table-shell networking-table-shell desktop-record-table">
              <div className="application-table-scroll">
                <table className="application-table networking-table">
                  <thead><tr>
                    <th>{language === "he" ? "איש קשר" : "Contact"}</th>
                    <th>{language === "he" ? "הקשר" : "Context"}</th>
                    <th>{language === "he" ? "הפעולה הבאה" : "Next action"}</th>
                    <th>{language === "he" ? "תזמון" : "Timing"}</th>
                    <th className="application-actions-heading">{language === "he" ? "פעולות" : "Actions"}</th>
                  </tr></thead>
                  <tbody>
                    {visibleContacts.map((contact) => {
                      const isExpanded = expandedContactId === contact.id;
                      return <Fragment key={contact.id}>
                        <tr className={`application-table-row ${isExpanded ? "application-table-row-expanded" : ""}`}>
                          <td className="networking-contact-cell"><span className="networking-avatar">{contact.name.slice(0, 1).toUpperCase()}</span><span><strong>{contact.name}</strong><small>{[contact.role, contact.company].filter(Boolean).join(" · ") || (language === "he" ? "קשר מקצועי" : "Professional contact")}</small></span></td>
                          <td><span className="networking-context"><strong>{contact.relationship || (language === "he" ? "קשר מקצועי" : "Professional contact")}</strong><select aria-label={`${language === "he" ? "מצב הקשר עם" : "Relationship health for"} ${contact.name}`} className="networking-health-select" onChange={(event) => setContacts((items) => items.map((item) => item.id === contact.id ? { ...item, trafficLight: event.target.value as TrafficLight } : item))} value={contact.trafficLight}><option value="none">{language === "he" ? "ללא סטטוס" : "No signal"}</option><option value="green">{language === "he" ? "🟢 מתקדם" : "🟢 Progressing"}</option><option value="yellow">{language === "he" ? "🟡 ממתין" : "🟡 Waiting"}</option><option value="red">{language === "he" ? "🔴 דורש טיפול" : "🔴 Needs attention"}</option></select></span></td>
                          <td><span className="networking-next-action"><strong>{contact.nextAction || (language === "he" ? "הגדירו צעד הבא" : "Set a next move")}</strong>{contact.nextActionDue && <small className={daysPast(contact.nextActionDue) > 0 && daysPast(contact.nextActionDue) <= 21 ? "text-rose-300" : ""}>{daysPast(contact.nextActionDue) > 21 ? (language === "he" ? "נדרש עדכון" : "Review status") : isPast(contact.nextActionDue) ? (language === "he" ? "באיחור · " : "Overdue · ") : ""}{formatDate(language, contact.nextActionDue)}</small>}{contact.nextAction && !contact.nextActionDue && <button className="text-button" onClick={() => openEditContact(contact, true)} type="button">{language === "he" ? "קביעת תאריך יעד" : "Set follow-up date"}</button>}</span></td>
                          <td>{contact.eventDateTime && !isPast(contact.eventDateTime) ? <span className="application-meeting-cell"><CalendarClock className="h-4 w-4" /><span><strong>{language === "he" ? "פגישה קרובה" : "Upcoming meeting"}</strong><small>{formatDate(language, contact.eventDateTime, true)}</small></span></span> : contact.nextActionDue ? <span className={`application-meeting-cell ${daysPast(contact.nextActionDue) > 21 ? "application-timing-muted" : ""}`}><Clock3 className="h-4 w-4" /><span><strong>{daysPast(contact.nextActionDue) > 21 ? (language === "he" ? "בדיקת סטטוס" : "Status check") : (language === "he" ? "יעד לפעולה" : "Action date")}</strong><small>{formatDate(language, contact.nextActionDue)}</small></span></span> : contact.lastContactDate ? <span className="application-meeting-cell application-timing-muted"><span><strong>{language === "he" ? "קשר אחרון" : "Last contact"}</strong><small>{formatDate(language, contact.lastContactDate)}</small></span></span> : <span className="application-timing-empty">{language === "he" ? "ללא מועד" : "No date"}</span>}</td>
                          <td className="application-row-actions"><button className="application-open-button" onClick={() => contact.nextAction ? openOutreachForContact(contact) : openEditContact(contact)} type="button">{contact.nextAction ? <MessagesSquare className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{contact.nextAction ? (language === "he" ? "הודעה" : "Message") : (language === "he" ? "צעד הבא" : "Next move")}</button><button aria-expanded={isExpanded} className="application-details-button" onClick={() => setExpandedContactId(isExpanded ? null : contact.id)} type="button"><span>{isExpanded ? (language === "he" ? "סגירה" : "Close") : (language === "he" ? "פרטים" : "Details")}</span><ChevronDown className={`h-4 w-4 transition ${isExpanded ? "rotate-180" : ""}`} /></button></td>
                        </tr>
                        {isExpanded && <tr className="application-detail-row"><td colSpan={5}>
                          <div className="application-detail-grid">
                            <div className="application-detail-block"><span>{language === "he" ? "פרטי קשר" : "Contact details"}</span><strong>{contact.email || contact.phone || (language === "he" ? "לא נוספו פרטים" : "No details added")}</strong><small>{contact.linkedInUrl ? "LinkedIn profile available" : (language === "he" ? "ללא קישור LinkedIn" : "No LinkedIn link")}</small></div>
                            <div className="application-detail-block"><span>{language === "he" ? "פגישה" : "Meeting"}</span><strong>{contact.eventType || (language === "he" ? "לא הוגדר סוג אירוע" : "No event type")}</strong><small>{contact.eventDateTime ? formatDate(language, contact.eventDateTime, true) : (language === "he" ? "לא נקבע מועד" : "Not scheduled")}</small></div>
                            <div className="application-detail-block application-detail-notes"><span>{language === "he" ? "הערות" : "Notes"}</span><p>{contact.notes || (language === "he" ? "אין הערות" : "No notes")}</p></div>
                          </div>
                          <div className="application-detail-actions">
                            <button className="text-button text-cyan-300" onClick={() => openOutreachForContact(contact)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "כתיבת הודעה" : "Write message"}</button>
                            <button className="text-button" onClick={() => openEditContact(contact)} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכה" : "Edit"}</button>
                            {contact.email && (() => {
                              // The composer opens with the note already written: the person edits a
                              // real message instead of starting from an empty window.
                              const message = outreachMessage({ name: contact.name, company: contact.company, role: contact.role, senderName: userProfile.name, language });
                              return <a className="text-button text-cyan-300" data-prefilled-email href={mailtoHref({ email: contact.email, subject: outreachSubject({ company: contact.company, role: contact.role, language }), body: message.body })}><Mail className="h-4 w-4" />{language === "he" ? "מייל" : "Email"}</a>;
                            })()}
                            {contact.phone && <a className="text-button text-emerald-300" data-prefilled-whatsapp href={whatsappHref({ phone: contact.phone, text: outreachMessage({ name: contact.name, company: contact.company, role: contact.role, senderName: userProfile.name, language }).body })} rel="noreferrer" target="_blank"><MessagesSquare className="h-4 w-4" />WhatsApp</a>}
                            {contact.phone && <a className="text-button text-emerald-300" href={`tel:${contact.phone}`}><Phone className="h-4 w-4" />{language === "he" ? "שיחה" : "Call"}</a>}
                            {contact.linkedInUrl && <a className="text-button text-sky-300" href={contact.linkedInUrl} rel="noreferrer" target="_blank"><LinkIcon className="h-4 w-4" />LinkedIn</a>}
                            <button className="text-button text-teal-700" onClick={() => { if (contact.eventDateTime) downloadICS(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company); else { openEditContact(contact); setNotice(language === "he" ? "הוסיפו תאריך ושעה כדי להפעיל את היומן." : "Add a date and time to enable calendar export."); } }} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "הוספה ליומן" : "Add to calendar"}</button>
                            {contact.eventDateTime && <button className="text-button text-teal-700" onClick={() => openGoogleCalendar(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company)} type="button"><CalendarPlus className="h-4 w-4" />Google Calendar</button>}
                            <button className="text-button text-rose-300" onClick={() => deleteContact(contact)} type="button"><Trash2 className="h-4 w-4" />{language === "he" ? "מחיקה" : "Delete"}</button>
                          </div>
                        </td></tr>}
                      </Fragment>;
                    })}
                  </tbody>
                </table>
              </div>
              <p className="application-table-hint"><span>↔</span>{language === "he" ? "בטלפון ניתן להחליק לצדדים כדי לראות את כל העמודות." : "On mobile, swipe sideways to see every column."}</p>
            </div></>
          )}
        </section>
  );
}

import { useTranslation } from "react-i18next";

export default function TermsOfService() {
    const { t } = useTranslation("pages");
    const sections = t("terms.sections", { returnObjects: true }) || [];

    return (
        <section className="py-12 md:py-16 bg-white min-h-[75vh]">
            <div className="max-w-[860px] mx-auto px-4 sm:px-6">
                <div className="mb-8 pb-4 border-b border-brand-100">
                    <h1 className="font-serif text-3xl md:text-4xl font-bold text-ink">
                        {t("terms.title")}
                    </h1>
                </div>

                <div className="text-muted text-base leading-relaxed space-y-4">
                    <p>{t("terms.intro")}</p>

                    {Array.isArray(sections) &&
                        sections.map((section, idx) => (
                            <div key={idx} className="space-y-3 pt-2">
                                <h2 className="font-serif text-lg font-bold text-ink">
                                    {section.heading}
                                </h2>
                                {Array.isArray(section.paragraphs) &&
                                    section.paragraphs.map((p, pIdx) => <p key={pIdx}>{p}</p>)}
                                {Array.isArray(section.bullets) && (
                                    <ul className="list-disc pl-6 space-y-1">
                                        {section.bullets.map((b, bIdx) => (
                                            <li key={bIdx}>{b}</li>
                                        ))}
                                    </ul>
                                )}
                                {Array.isArray(section.afterParagraphs) &&
                                    section.afterParagraphs.map((ap, apIdx) => (
                                        <p key={apIdx}>{ap}</p>
                                    ))}
                            </div>
                        ))}
                </div>
            </div>
        </section>
    );
}

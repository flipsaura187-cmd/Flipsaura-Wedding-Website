import { useTranslation } from "react-i18next";

export default function PrivacyPolicy() {
    const { t } = useTranslation("pages");
    const paragraphs = t("privacy.paragraphs", { returnObjects: true }) || [];

    return (
        <section className="py-12 md:py-16 bg-white min-h-[75vh]">
            <div className="max-w-[860px] mx-auto px-4 sm:px-6">
                <div className="mb-8 pb-4 border-b border-brand-100">
                    <h1 className="font-serif text-3xl md:text-4xl font-bold text-ink">
                        {t("privacy.title")}
                    </h1>
                </div>

                <div className="text-muted text-base leading-relaxed space-y-4">
                    {Array.isArray(paragraphs) &&
                        paragraphs.map((text, idx) => <p key={idx}>{text}</p>)}

                    <address className="not-italic bg-brand-50 p-4 rounded-xl border border-brand-100 text-ink font-medium my-4">
                        {t("privacy.emailLabel")}{" "}
                        <a href="mailto:info.Beplanr@gmail.com" className="text-brand-700 underline font-semibold">
                            info.Beplanr@gmail.com
                        </a>
                        <br />
                        {t("privacy.phoneLabel")} 8210342541
                    </address>

                    <p>{t("privacy.closing")}</p>
                </div>
            </div>
        </section>
    );
}

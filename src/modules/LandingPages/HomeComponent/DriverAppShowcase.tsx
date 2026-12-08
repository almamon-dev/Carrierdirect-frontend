import useScrollReveal from "@/Hooks/useScrollReveal";
import { API_CONFIG } from "@/config/api";
import { ClipboardCheck, Navigation, UploadCloud } from "lucide-react";
import { useLandingCMS } from "../components/useLandingCMS";

const DEFAULT_DRIVER_APP_IMAGE = "/images/Driver%20App%20Interface%20Mockup%20Trio.png";

function getAssetUrl(url?: string | null): string {
  if (!url || typeof url !== "string" || url.trim() === "") return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  if (trimmed.startsWith("/images/")) {
    return trimmed;
  }
  const apiBase = API_CONFIG.baseURL ? API_CONFIG.baseURL.replace(/\/api\/?$/, "") : "http://localhost:8000";
  return `${apiBase}/${trimmed.replace(/^\//, "")}`;
}

export default function DriverAppShowcase() {
  const reveal = useScrollReveal();
  const { getSection, isSectionEnabled } = useLandingCMS();
  const cms = getSection("driver_app");

  if (!isSectionEnabled("driver_app")) {
    return null;
  }

  const title = cms?.title || "Driver App for On-the-Go Operations";
  const subtitle =
    cms?.subtitle ||
    "A dedicated mobile app for drivers to receive jobs, navigate efficiently, and complete deliveries with POD.";

  const playStoreUrl = cms?.content?.play_store_url || "https://play.google.com";
  const appStoreUrl = cms?.content?.app_store_url || "https://apple.com/app-store";

  // Single showcase image uploaded from Admin CMS
  const showcaseImage =
    cms?.content?.image ||
    cms?.content?.preview_image ||
    cms?.content?.app_image ||
    cms?.content?.mockup_image;

  const defaultFeatures = [
    {
      title: "Receive & Manage Jobs",
      description: "Instant trip assignment alerts and order manifests.",
      icon: "ClipboardCheck",
    },
    {
      title: "Turn-by-Turn Navigation",
      description: "Optimized truck routes with live Google Maps navigation.",
      icon: "Navigation",
    },
    {
      title: "Upload POD & Update Status",
      description: "Capture photo and digital receiver signature in one click.",
      icon: "UploadCloud",
    },
  ];

  const features =
    Array.isArray(cms?.content?.features) && cms.content.features.length > 0
      ? cms.content.features
      : defaultFeatures;

  const renderIcon = (iconName: string) => {
    switch (iconName) {
      case "ClipboardCheck":
        return <ClipboardCheck className="w-4 h-4 text-[#ea580c]" />;
      case "Navigation":
        return <Navigation className="w-4 h-4 text-[#ea580c]" />;
      case "UploadCloud":
      default:
        return <UploadCloud className="w-4 h-4 text-[#ea580c]" />;
    }
  };

  return (
    <section id="driver-app" className="bg-transparent py-5 sm:py-7 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div
          ref={reveal.ref}
          className={`grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-center reveal ${reveal.isVisible ? "visible" : ""
            }`}
        >
          {/* Left Column: Heading, Subtitle & App Store Badges */}
          <div className="lg:col-span-4 space-y-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight leading-tight mb-1.5">
                <span className="text-[#ea580c] block">Driver App</span>
                for On-the-Go Operations
              </h2>
              <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
                {subtitle}
              </p>
            </div>

            {/* Store Download Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {/* Google Play Store Badge */}
              <a
                href={playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-black hover:bg-gray-800 text-white rounded-[4px] transition-all shadow-md hover:scale-[1.02] active:scale-95"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M3.609 1.814L13.792 12 3.61 22.186c-.378-.403-.61-.954-.61-1.579V3.393c0-.625.232-1.176.61-1.579zm11.235 11.238l2.083 2.083-11.89 6.848 9.807-8.931zm0-2.104L5.037 1.996l11.89 6.848-2.083 2.104zm1.488 1.052l3.411 1.964c.942.542.942 1.428 0 1.97l-3.411 1.964-2.34-2.34 2.34-2.34z" />
                </svg>
                <div className="text-left">
                  <span className="block text-[8px] uppercase tracking-wider text-gray-300 leading-none">GET IT ON</span>
                  <span className="block text-[11px] font-bold leading-tight">Google Play</span>
                </div>
              </a>

              {/* Apple App Store Badge */}
              <a
                href={appStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-black hover:bg-gray-800 text-white rounded-[4px] transition-all shadow-md hover:scale-[1.02] active:scale-95"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 0.92-2.85-.9.04-1.99.6-2.63 1.35-.57.65-1.06 1.72-.93 2.74 1 .08 2.02-.49 2.64-1.24z" />
                </svg>
                <div className="text-left">
                  <span className="block text-[8px] uppercase tracking-wider text-gray-300 leading-none">Download on the</span>
                  <span className="block text-[11px] font-bold leading-tight">App Store</span>
                </div>
              </a>
            </div>
          </div>

          {/* Center Column: CMS Showcase Image with Local Default 3-Phone Mockup Fallback */}
          <div className="lg:col-span-5 flex justify-center items-center py-2 overflow-visible">
            <div className="relative mx-auto max-w-lg w-full flex items-center justify-center overflow-visible">
              <img
                src={showcaseImage ? getAssetUrl(showcaseImage) : DEFAULT_DRIVER_APP_IMAGE}
                alt="CarrierDirect Driver App Showcase"
                onError={(e) => {
                  const el = e.currentTarget;
                  if (el.dataset.fallbackApplied) return;
                  el.dataset.fallbackApplied = "1";
                  el.src = DEFAULT_DRIVER_APP_IMAGE;
                }}
                className="w-full h-auto max-h-[440px] sm:max-h-[480px] object-contain drop-shadow-xl"
              />
            </div>
          </div>

          {/* Right Column: 3 Highlights */}
          <div className="lg:col-span-3 space-y-3.5">
            {features.map((feature: any, idx: number) => (
              <div key={idx} className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-md bg-orange-100/70 text-[#ea580c] flex items-center justify-center shrink-0 mt-0.5">
                  {renderIcon(feature.icon)}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-xs sm:text-sm mb-0.5">
                    {feature.title}
                  </h3>
                  {feature.description && (
                    <p className="text-gray-500 text-[11px] sm:text-xs leading-relaxed">
                      {feature.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}

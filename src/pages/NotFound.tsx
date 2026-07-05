import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";

const NotFound = () => {
  const location = useLocation();

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black pt-safe-mobile pt-20 pb-16 flex items-center justify-center px-4 overflow-hidden">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.35) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.35) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.45) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.55) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.35) 0%, transparent 80%)
          `,
        }}
      />
      {/* Subtle grid overlay */}
      <div className="absolute inset-0 z-0 opacity-[0.22] pointer-events-none">
        <div className="h-full w-full bg-[radial-gradient(circle_at_1px_1px,rgba(248,250,252,0.9)_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.9)_1px,transparent_0)] [background-size:32px_32px]" />
      </div>

      {/* Decorative glow blobs */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute left-1/2 top-24 -translate-x-1/2 h-72 w-72 rounded-full bg-amber-200/40 blur-3xl dark:bg-indigo-500/20" />
        <div className="absolute left-10 bottom-10 h-72 w-72 rounded-full bg-pink-200/50 blur-3xl dark:bg-purple-500/20" />
        <div className="absolute right-10 bottom-24 h-72 w-72 rounded-full bg-yellow-200/50 blur-3xl dark:bg-slate-500/20" />
      </div>

      <motion.div
        className="relative z-10 w-full max-w-3xl text-center"
        initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        {/* 404 headline */}
        <div className="relative mb-5">
          <h1
            className="text-[6rem] sm:text-[7rem] md:text-[8rem] leading-none font-sans font-semibold tracking-tight text-gray-900 dark:text-gray-100"
            style={{
              fontVariantNumeric: "normal",
              // Disable slashed/dotted zero if a font enables it.
              fontFeatureSettings: '"zero" 0',
            }}
          >
            404
          </h1>
        </div>

        {/* Main message */}
        <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900 dark:text-gray-100 mb-3">
          Sorry! Page not found
        </h2>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-xl mx-auto mb-8">
          It looks like the page you&apos;re looking for doesn&apos;t exist or might have been moved.
          Don&apos;t worry — we&apos;ll get you back on track.
        </p>

        {/* Actions */}
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center px-6 sm:px-8 py-3 rounded-full bg-black text-white text-sm sm:text-base font-medium shadow-[0_18px_50px_rgba(0,0,0,0.18)] hover:shadow-[0_22px_60px_rgba(0,0,0,0.22)] hover:bg-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-gray-900 transition-all duration-200 hover:-translate-y-0.5"
          >
            Back to homepage
          </Link>

          <Link
            to="/explore"
            className="hidden sm:inline-flex items-center justify-center px-6 sm:px-8 py-3 rounded-full bg-white/70 dark:bg-gray-900/40 text-gray-900 dark:text-gray-100 text-sm sm:text-base font-medium border border-white/50 dark:border-white/10 backdrop-blur-md hover:bg-white/90 dark:hover:bg-gray-900/60 transition-all duration-200 hover:-translate-y-0.5"
          >
            Explore events
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default NotFound;

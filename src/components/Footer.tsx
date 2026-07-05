import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Twitter, Instagram, Github } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="relative z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Content */}
        <div className="py-2">
          {/* Border above links */}
          <div className="flex justify-center mb-4">
            <div className="w-[600px] h-px bg-slate-300 dark:bg-slate-600"></div>
          </div>

          {/* Logo and Meet the Team */}
          <div className="flex justify-center items-center gap-8 mb-4 relative z-10">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 200 200" className="h-5 w-5 transition-all duration-300 filter grayscale opacity-70 hover:filter-none hover:opacity-100">
              <g clipPath="url(#cs_clip_1_star-13_footer)">
                <mask id="cs_mask_1_star-13_footer" style={{maskType:'alpha'}} width="200" height="200" x="0" y="0" maskUnits="userSpaceOnUse">
                  <path fill="#fff" d="M2.178 12.427C.158 5.905-.85 2.644.897.897 2.644-.85 5.905.159 12.427 2.177l50.984 15.781a24.58 24.58 0 0116.213 16.213L100 100 34.17 79.624a24.58 24.58 0 01-16.213-16.213L2.178 12.427z"></path>
                  <path fill="#fff" d="M100.002 100l65.826 20.375a24.578 24.578 0 0116.213 16.213l15.781 50.984c2.019 6.522 3.028 9.783 1.281 11.53-1.748 1.748-5.009.738-11.53-1.28l-50.984-15.781a24.58 24.58 0 01-16.213-16.213l-20.375-65.827-20.375 65.828a24.582 24.582 0 01-16.213 16.213l-50.984 15.78c-6.522 2.019-9.783 3.028-11.53 1.281-1.748-1.747-.739-5.008 1.28-11.53l15.78-50.984a24.58 24.58 0 0116.214-16.213L100 100l20.376-65.828a24.58 24.58 0 0116.213-16.213l50.984-15.78c6.522-2.02 9.783-3.029 11.53-1.281 1.747 1.747.738 5.008-1.281 11.53l-15.78 50.984a24.582 24.582 0 01-16.213 16.213L100.002 100z"></path>
                </mask>
                <g mask="url(#cs_mask_1_star-13_footer)">
                  <path fill="#fff" d="M200 0H0v200h200V0z"></path>
                  <path fill="#FFF500" fillOpacity="0.44" d="M200 0H0v200h200V0z"></path>
                  <g filter="url(#filter0_f_748_4314_footer)">
                    <ellipse cx="100" cy="10.5" fill="#FF00D6" rx="88" ry="49.5"></ellipse>
                    <ellipse cx="57.5" cy="160" fill="#07FFE1" rx="64.5" ry="45"></ellipse>
                    <path fill="#06F" d="M211 131H93v120h118V131z"></path>
                  </g>
                </g>
              </g>
              <defs>
                <filter id="filter0_f_748_4314_footer" width="378" height="450" x="-87" y="-119" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
                  <feFlood floodOpacity="0" result="BackgroundImageFix"></feFlood>
                  <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"></feBlend>
                  <feGaussianBlur result="effect1_foregroundBlur_748_4314_footer" stdDeviation="40"></feGaussianBlur>
                </filter>
                <clipPath id="cs_clip_1_star-13_footer">
                  <path fill="#fff" d="M0 0H200V200H0z"></path>
                </clipPath>
              </defs>
              <g style={{mixBlendMode:'overlay'}} mask="url(#cs_mask_1_star-13_footer)">
                <path fill="gray" stroke="transparent" d="M200 0H0v200h200V0z" filter="url(#cs_noise_1_star-13_footer)"></path>
              </g>
              <defs>
                <filter id="cs_noise_1_star-13_footer" width="100%" height="100%" x="0%" y="0%" filterUnits="objectBoundingBox">
                  <feTurbulence baseFrequency="0.6" numOctaves="5" result="out1" seed="4"></feTurbulence>
                  <feComposite in="out1" in2="SourceGraphic" operator="in" result="out2"></feComposite>
                  <feBlend in="SourceGraphic" in2="out2" mode="overlay" result="out3"></feBlend>
                </filter>
              </defs>
            </svg>
            <Link 
              to="/team" 
              className="text-slate-600 dark:text-slate-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer relative z-10"
            >
              Meet the Team
            </Link>
          </div>

                </div>
      </div>
    </footer>
  );
};
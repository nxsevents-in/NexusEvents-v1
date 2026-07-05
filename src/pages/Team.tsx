import React from 'react';
import { Header } from '@/components/Header';
import { Github, Linkedin, Globe } from 'lucide-react';

interface TeamMember {
  name: string;
  role: string;
  image: string;
  accentColor: string;
  github?: string;
  linkedin?: string;
  website?: string;
}

const teamMembers: TeamMember[] = [
  {
    name: "Swastik Patil",
    role: "Backend Developer",
    image: "/assets/images/placeholders/placeholder.svg",
    accentColor: "bg-blue-500",
    github: "https://github.com/SwastiK-P",
    linkedin: "https://www.linkedin.com/in/swastik-patil-a5714a228/",
    website: "https://swastikk.tech"
  },
  {
    name: "Tanvi Patil",
    role: "Database Engineer",
    image: "/assets/images/placeholders/placeholder.svg",
    accentColor: "bg-gray-800",
    github: "#",
    linkedin: "#",
    website: "#"
  },
  {
    name: "Vivek Pawade",
    role: "Frontend Developer",
    image: "/assets/images/placeholders/placeholder.svg",
    accentColor: "bg-orange-500",
    github: "#",
    linkedin: "#",
    website: "#"
  }
];

const Team = () => {
  return (
    <div className="min-h-screen w-full bg-white dark:bg-black">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />
      
      {/* Header is now rendered globally in App.tsx */}
      {/* Main Content */}
      <div className="pt-16 pb-20 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header Section */}
          <div className="text-center mb-16">
            {/* Nexus Logo - app icon style */}
            <div className="flex items-center justify-center mb-8 pt-8">
              <img
                src="/assets/images/branding/icon-192x192.png"
                alt="Nexus Events logo"
                className="h-24 w-24 rounded-2xl shadow-[0_18px_45px_rgba(0,0,0,0.18)] border border-white/70 dark:border-white/10 object-contain bg-white dark:bg-black"
              />
            </div>
            
            <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 dark:text-gray-100 mb-8 max-w-4xl mx-auto leading-[1.24]">
              Meet the passionate team behind NexusEvents.
            </h1>
            
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              We're dedicated to connecting people through meaningful events and building the future of event discovery and management.
            </p>
          </div>

          {/* Team Grid */}
          <div className="flex justify-center">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl">
            {teamMembers.map((member, index) => (
                              <div key={index} className="relative h-96 w-80 shadow-md hover:shadow-lg dark:shadow-gray-800 dark:hover:shadow-gray-700 transition-shadow duration-300 overflow-hidden">
                {/* Full Card Background Image */}
                {member.image !== "/assets/images/placeholders/placeholder.svg" ? (
                  <img 
                    src={member.image} 
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-300 dark:bg-gray-700 flex items-center justify-center">
                    <span className="text-6xl font-semibold text-gray-600 dark:text-gray-300">
                      {member.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                )}
                
                {/* Name and Designation Overlay - Bottom */}
                <div className="absolute bottom-3 left-3 right-3 bg-white/70 dark:bg-gray-800/70 p-3">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                      {member.name}
                    </h3>
                    <div className="flex items-center gap-2">
                      {member.github && (
                        <a 
                          href={member.github}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                          aria-label={`${member.name}'s GitHub`}
                        >
                          <Github className="w-4 h-4" />
                        </a>
                      )}
                      {member.website && (
                        <a 
                          href={member.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                          aria-label={`${member.name}'s Website`}
                        >
                          <Globe className="w-4 h-4" />
                        </a>
                      )}
                      {member.linkedin && (
                        <a 
                          href={member.linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                          aria-label={`${member.name}'s LinkedIn`}
                        >
                          <Linkedin className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-300">
                    {member.role}
                  </p>
                </div>
              </div>
            ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Team;

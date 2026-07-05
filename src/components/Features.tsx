import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, CreditCard, Users, BarChart3, Video, Globe, Smartphone, Shield, Zap } from "lucide-react";

const features = [{
  icon: Calendar,
  title: "Beautiful Event Pages",
  description: "Create stunning event pages with customizable themes that capture your event's unique personality.",
  gradient: "from-purple-500 to-pink-500"
}, {
  icon: CreditCard,
  title: "Seamless Ticketing",
  description: "Sell tickets with zero fees and instant payouts. Accept payments from anywhere in the world.",
  gradient: "from-blue-500 to-cyan-500"
}, {
  icon: Users,
  title: "Guest Management",
  description: "Effortlessly manage registrations, check-ins, and guest communications all in one place.",
  gradient: "from-green-500 to-emerald-500"
}, {
  icon: BarChart3,
  title: "Real-time Analytics",
  description: "Track ticket sales, attendance, and engagement with detailed insights and reporting.",
  gradient: "from-orange-500 to-red-500"
}, {
  icon: Video,
  title: "Virtual Events",
  description: "Host hybrid and virtual events with integrated video streaming and interactive features.",
  gradient: "from-indigo-500 to-purple-500"
}, {
  icon: Globe,
  title: "Global Reach",
  description: "Connect with audiences worldwide with multi-language support and international payments.",
  gradient: "from-teal-500 to-blue-500"
}];

const integrations = [{
  icon: Smartphone,
  name: "Mobile App",
  description: "Manage events on the go"
}, {
  icon: Shield,
  name: "Enterprise Security",
  description: "Bank-grade security"
}, {
  icon: Zap,
  name: "API Access",
  description: "Integrate with your tools"
}];

export const Features = () => {
  return (
    <section className="py-24">
      <div className="container mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Everything you need to host amazing events
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            From beautiful event pages to seamless ticketing, we've got you covered.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {features.map((feature, index) => (
            <Card key={index} className="p-6 border-0 shadow-lg hover:shadow-xl transition-shadow">
              <div className={`w-12 h-12 rounded-lg bg-gradient-to-r ${feature.gradient} flex items-center justify-center mb-4`}>
                <feature.icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </Card>
          ))}
        </div>

        <div className="text-center">
          <h3 className="text-2xl font-semibold text-gray-900 mb-8">Integrations & Extensions</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {integrations.map((integration, index) => (
              <div key={index} className="text-center">
                <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center mx-auto mb-3">
                  <integration.icon className="w-6 h-6 text-gray-600" />
                </div>
                <h4 className="font-semibold text-gray-900 mb-1">{integration.name}</h4>
                <p className="text-gray-600 text-sm">{integration.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
import { Card } from "@/components/ui/card";
import { Star } from "lucide-react";

const testimonials = [{
  name: "Sarah Chen",
  role: "Event Director at TechCorp",
  avatar: "https://images.unsplash.com/photo-1494790108755-2616b612b9ff?w=150&h=150&fit=crop&crop=face",
  content: "Nexus has completely transformed how we manage our tech conferences. The seamless ticketing and beautiful event pages have increased our attendance by 40%.",
  rating: 5
}, {
  name: "Marcus Rodriguez",
  role: "Community Manager",
  avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face",
  content: "The analytics dashboard gives us incredible insights into our community events. We can see what resonates with our audience and optimize accordingly.",
  rating: 5
}, {
  name: "Emily Watson",
  role: "Startup Founder",
  avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face",
  content: "As a small team, we needed something powerful yet simple. Nexus's interface is intuitive and the support team is incredibly responsive.",
  rating: 5
}, {
  name: "David Kim",
  role: "Wedding Planner",
  avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face",
  content: "The customization options are endless. Every event page we create feels unique and perfectly captures the couple's personality.",
  rating: 5
}, {
  name: "Lisa Thompson",
  role: "Corporate Events Lead",
  avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face",
  content: "The virtual event capabilities saved our annual conference during the pandemic. Now we use it for hybrid events and love the flexibility.",
  rating: 5
}, {
  name: "James Wilson",
  role: "Non-profit Director",
  avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face",
  content: "Zero fees on tickets means more money goes directly to our cause. The platform has helped us raise 25% more for our charity events.",
  rating: 5
}];

export const Testimonials = () => {
  return (
    <section className="py-24 bg-gray-50">
      <div className="container mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Loved by event organizers worldwide
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            See what our users have to say about their experience with Nexus.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <Card key={index} className="p-6 border-0 shadow-lg hover:shadow-xl transition-shadow">
              <div className="flex items-center mb-4">
                <img
                  src={testimonial.avatar}
                  alt={testimonial.name}
                  className="w-12 h-12 rounded-full object-cover mr-4"
                />
                <div>
                  <h4 className="font-semibold text-gray-900">{testimonial.name}</h4>
                  <p className="text-sm text-gray-600">{testimonial.role}</p>
                </div>
              </div>
              
              <div className="flex items-center mb-4">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 text-yellow-400 fill-current" />
                ))}
              </div>
              
              <p className="text-gray-700 leading-relaxed">"{testimonial.content}"</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
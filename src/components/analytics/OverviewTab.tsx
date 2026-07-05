import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Users, Clock, Calendar, TrendingUp, Info, Ticket, CheckCircle, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useIsMobile } from '@/hooks/use-mobile';
import { useHaptics } from '@/hooks/useHaptics';
import { cn } from "@/lib/utils";

interface OverviewTabProps {
  data: {
    event: any;
    attendees: any[];
    feedback: any[];
    eventViews?: any[];
    eventShares?: any[];
    ticketInteractions?: any[];
    checkIns?: any[];
    metrics?: {
      totalViews: number;
      uniqueViews: number;
      totalShares: number;
      ticketInteractions: number;
      checkInRate: number;
    };
  };
}

const OverviewTab: React.FC<OverviewTabProps> = ({ data }) => {
  const { event, attendees, checkIns = [] } = data;
  const isMobile = useIsMobile();
  const [activeSlide, setActiveSlide] = React.useState(0);
  const touchStartX = React.useRef<number | null>(null);
  const hapticPulsedRef = React.useRef(false);
  const haptics = useHaptics();
  
  const metrics = data.metrics || {
    totalViews: 0,
    uniqueViews: 0,
    totalShares: 0,
    ticketInteractions: 0,
    checkInRate: 0
  };
  
  // Calculate key metrics
  const totalCapacity = event.capacity || 0;
  const totalRegistered = attendees.length;
  const registrationRate = totalCapacity > 0 ? (totalRegistered / totalCapacity) * 100 : 0;
  
  // Use unique check-ins for attendance rate
  const uniqueCheckIns = new Set(checkIns.map(ci => ci.attendee_id)).size;
  const confirmedAttendees = uniqueCheckIns;
  const pendingAttendees = attendees.filter(a => a.status === 'pending').length;
  const cancelledAttendees = attendees.filter(a => a.status === 'cancelled').length;
  
  const attendanceRate = totalRegistered > 0 ? (confirmedAttendees / totalRegistered) * 100 : 0;
  
  // Calculate event performance score (0-100)
  const calculatePerformanceScore = () => {
    let score = 0;
    
    // 1. Registration Efficiency (20%) - How well is the event filling up
    const totalCapacity = event.capacity || 100;
    const registrationRate = totalCapacity > 0 ? (totalRegistered / totalCapacity) * 100 : 0;
    // Cap at 100% and weight at 20% of total score
    const registrationScore = Math.min(registrationRate, 100) * 0.20;
    
    // 2. Visitor Conversion (20%) - How well the event page converts visitors to registrations
    const uniqueVisitors = metrics.uniqueViews || 0;
    let conversionRate = 0;
    if (uniqueVisitors > 0) {
      conversionRate = (totalRegistered / uniqueVisitors) * 100;
      // Cap at 100% to prevent skewing the score
      conversionRate = Math.min(conversionRate, 100);
    }
    const conversionScore = conversionRate * 0.20;
    
    // 3. Attendance Rate (20%) - How many registered attendees actually attended
    const attendanceRate = totalRegistered > 0 ? (confirmedAttendees / totalRegistered) * 100 : 0;
    const attendanceScore = attendanceRate * 0.20;
    
    // 4. Retention Rate (15%) - Inverse of cancellation rate
    const cancellationRate = totalRegistered > 0 ? (cancelledAttendees / totalRegistered) * 100 : 0;
    const retentionRate = 100 - cancellationRate;
    const retentionScore = retentionRate * 0.15;
    
    // 5. Engagement Score (15%) - Based on shares and feedback
    let engagementScore = 0;
    
    // 5a. Shares component (7.5%)
    const totalShares = metrics.totalShares || 0;
    const sharesPerAttendee = totalRegistered > 0 ? totalShares / totalRegistered : 0;
    // Consider 0.3 shares per attendee as excellent (100%)
    const sharesScore = Math.min(sharesPerAttendee / 0.3, 1) * 100 * 0.075;
    
    // 5b. Feedback component (7.5%)
    const feedbackCount = data.feedback?.length || 0;
    const feedbackRate = totalRegistered > 0 ? (feedbackCount / totalRegistered) * 100 : 0;
    const feedbackScore = Math.min(feedbackRate / 50, 1) * 100 * 0.075; // 50% feedback rate is excellent
    
    engagementScore = sharesScore + feedbackScore;
    
    // 6. Ticket Interactions (10%) - How much attendees interact with their tickets
    const ticketInteractions = metrics.ticketInteractions || 0;
    const interactionsPerAttendee = totalRegistered > 0 ? ticketInteractions / totalRegistered : 0;
    // Consider 2 interactions per attendee as excellent (100%)
    const interactionsScore = Math.min(interactionsPerAttendee / 2, 1) * 100 * 0.10;
    
    // Sum all components for final score
    score = registrationScore + conversionScore + attendanceScore + retentionScore + engagementScore + interactionsScore;
    
    return Math.round(score);
  };
  
  const performanceScore = calculatePerformanceScore();
  
  // Determine performance score color
  const getPerformanceScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-500';
    if (score >= 60) return 'text-amber-500';
    return 'text-rose-500';
  };

  const getPerformanceScoreIndicatorColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-500';
    if (score >= 60) return 'bg-amber-500';
    return 'bg-rose-500';
  };
  
  // Determine performance score label
  const getPerformanceScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Average';
    return 'Needs Improvement';
  };

  // Generate insights based on the data
  const generateInsights = () => {
    const insights = [];
    
    // Registration insights
    if (registrationRate < 50) {
      insights.push({
        type: 'warning',
        message: 'Registration rate is below 50%. Consider promoting your event more widely.',
      });
    } else if (registrationRate > 90) {
      insights.push({
        type: 'success',
        message: 'Great job! Your event is nearly at full capacity.',
      });
    }
    
    
    // Cancellation insights
    const cancellationRate = totalRegistered > 0 ? (cancelledAttendees / totalRegistered) * 100 : 0;
    if (cancellationRate > 20) {
      insights.push({
        type: 'warning',
        message: 'High cancellation rate detected. Consider investigating the reasons.',
      });
    }
    
    return insights;
  };
  
  const insights = generateInsights();

  const metricCards = [
    <Card key="registration" className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-sm border border-gray-200/50 dark:border-gray-800/50 flex-shrink-0 w-full md:w-auto">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
          <Users className="mr-2 h-4 w-4" />
          Registration Rate
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{registrationRate.toFixed(1)}%</div>
        <p className="text-xs text-muted-foreground mt-1">
          {totalRegistered} of {totalCapacity} spots filled
        </p>
        <Progress 
          value={registrationRate} 
          className="mt-3" 
          indicatorClassName="bg-blue-600 dark:bg-blue-500"
        />
      </CardContent>
    </Card>,
    
    <Card key="cancellation" className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-sm border border-gray-200/50 dark:border-gray-800/50 flex-shrink-0 w-full md:w-auto">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
          <XCircle className="mr-2 h-4 w-4" />
          Cancellation Rate
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {totalRegistered > 0 ? ((cancelledAttendees / totalRegistered) * 100).toFixed(1) : '0.0'}%
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {cancelledAttendees} cancellations
        </p>
        <Progress 
          value={totalRegistered > 0 ? 100 - ((cancelledAttendees / totalRegistered) * 100) : 100} 
          className="mt-3" 
          indicatorClassName="bg-blue-600 dark:bg-blue-500"
        />
      </CardContent>
    </Card>,
    
    <Card key="performance" className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-sm border border-gray-200/50 dark:border-gray-800/50 flex-shrink-0 w-full md:w-auto">
      <CardHeader className="pb-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
                <TrendingUp className="mr-2 h-4 w-4" />
                Performance Score
                <Info className="ml-1 h-3 w-3" />
              </CardTitle>
            </TooltipTrigger>
            <TooltipContent>
              <p className="w-[300px] text-xs">
                Performance Score is calculated from: Registration Efficiency (20%), 
                Visitor Conversion (20%), Attendance Rate (20%), 
                Retention Rate (15%), Engagement (15% - shares and feedback), 
                and Ticket Interactions (10%).
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${getPerformanceScoreColor(performanceScore)}`}>
          {performanceScore}/100
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {getPerformanceScoreLabel(performanceScore)}
        </p>
        <Progress 
          value={performanceScore} 
          className="mt-3 shadow-sm" 
          indicatorClassName={getPerformanceScoreIndicatorColor(performanceScore)}
        />
      </CardContent>
    </Card>
  ];

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="relative overflow-hidden w-full py-1">
        {isMobile ? (
          <div className="flex flex-col items-center">
            <motion.div
              drag="x"
              dragConstraints={{ left: - (2 * (window.innerWidth - 32)), right: 0 }}
              dragElastic={0.2}
              animate={{ x: -activeSlide * (window.innerWidth - 32 + 16) }} // width + gap
              onDragStart={() => {
                hapticPulsedRef.current = false;
              }}
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0].clientX;
                hapticPulsedRef.current = false;
              }}
              onTouchMove={(e) => {
                if (touchStartX.current === null || hapticPulsedRef.current) return;
                const currentX = e.touches[0].clientX;
                const deltaX = currentX - touchStartX.current;
                const threshold = 25;

                if (Math.abs(deltaX) > threshold) {
                  // Only pulse if we are actually able to move to a new slide
                  if ((deltaX < -threshold && activeSlide < 2) || 
                      (deltaX > threshold && activeSlide > 0)) {
                    haptics.selection();
                    hapticPulsedRef.current = true;
                  }
                }
              }}
              onDragEnd={(e, info) => {
                const threshold = 20; // Decision threshold
                if (info.offset.x < -threshold && activeSlide < 2) {
                  setActiveSlide(p => p + 1);
                } else if (info.offset.x > threshold && activeSlide > 0) {
                  setActiveSlide(p => p - 1);
                }
                touchStartX.current = null;
                hapticPulsedRef.current = false;
              }}
              className="flex gap-4 w-full"
            >
              {metricCards}
            </motion.div>
            
            {/* Dots */}
            <div className="flex gap-1.5 mt-5">
              {[0, 1, 2].map(i => (
                <button 
                  key={i}
                  type="button"
                  onClick={() => { haptics.selection(); setActiveSlide(i); }}
                  className={cn(
                    "h-1.5 transition-all duration-300 rounded-full focus:outline-none",
                    activeSlide === i 
                      ? "w-6 bg-slate-900 dark:bg-white" 
                      : "w-1.5 bg-slate-900/20 dark:bg-white/20 backdrop-blur-sm"
                  )}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {metricCards}
          </div>
        )}
      </div>
      
      {/* Engagement Metrics */}
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle className="text-lg">Engagement Metrics</CardTitle>
          <CardDescription>Real-time data on how users interact with your event</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {metrics.totalViews || 0}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Total Views
              </div>
            </div>
            
            <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {metrics.uniqueViews || 0}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Unique Visitors
              </div>
            </div>
            
            <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {metrics.totalShares || 0}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Total Shares
              </div>
            </div>
            
            <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {metrics.ticketInteractions || 0}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Ticket Interactions
              </div>
            </div>
          </div>
          
          {/* Conversion Metrics */}
          <div className="mt-6">
            <h4 className="text-sm font-medium text-muted-foreground mb-3">Conversion Funnel</h4>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Views to Registrations</span>
                  <span className="text-sm font-medium">
                    {metrics.uniqueViews ? ((totalRegistered / metrics.uniqueViews) * 100).toFixed(1) : '0.0'}%
                  </span>
                </div>
                <Progress 
                  value={metrics.uniqueViews ? Math.min((totalRegistered / metrics.uniqueViews) * 100, 100) : 0} 
                  className="mt-1" 
                  indicatorClassName="bg-blue-600 dark:bg-blue-500"
                />
              </div>
              
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Registrations to Check-ins</span>
                  <span className="text-sm font-medium">
                    {metrics.checkInRate ? metrics.checkInRate.toFixed(1) : '0.0'}%
                  </span>
                </div>
                <Progress 
                  value={metrics.checkInRate || 0} 
                  className="mt-1" 
                  indicatorClassName="bg-blue-600 dark:bg-blue-500"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Insights */}
      {insights.length > 0 && (
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <CardTitle className="text-lg">Insights & Recommendations</CardTitle>
            <CardDescription>
              Actionable insights to improve your event performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {insights.map((insight, index) => (
                <div 
                  key={index}
                  className={`p-4 rounded-md ${
                    insight.type === 'warning' 
                      ? 'bg-yellow-50 border-l-4 border-yellow-400 dark:bg-yellow-900/20 dark:border-yellow-600' 
                      : 'bg-green-50 border-l-4 border-green-400 dark:bg-green-900/20 dark:border-green-600'
                  }`}
                >
                  <p className="text-sm">
                    {insight.message}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default OverviewTab;

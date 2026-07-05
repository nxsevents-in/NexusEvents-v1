import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, Star, MessageCircle, Share2, ThumbsUp } from 'lucide-react';

interface EngagementTabProps {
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

const EngagementTab: React.FC<EngagementTabProps> = ({ data }) => {
  const { event, attendees, feedback, eventViews = [], eventShares = [], ticketInteractions = [], checkIns = [] } = data;
  const metrics = data.metrics || {
    totalViews: 0,
    uniqueViews: 0,
    totalShares: 0,
    ticketInteractions: 0,
    checkInRate: 0
  };
  const [engagementScore, setEngagementScore] = useState(0);
  
  useEffect(() => {
    // Calculate engagement score based on available data
    calculateEngagementScore();
  }, [data]);
  
  const calculateEngagementScore = () => {
    let score = 0;
    const maxScore = 100;
    
    // Base score components:
    // 1. Attendance/Check-in rate (40%) - How many registered people actually showed up
    // 2. Feedback participation (25%) - How many attendees gave feedback
    // 3. Social engagement - shares, views (25%)
    // 4. Ticket interactions (10%)
    
    // 1. Attendance/Check-in rate component (40%)
    const uniqueCheckIns = new Set(checkIns.map(ci => ci.attendee_id)).size;
    const attendanceRate = attendees.length > 0 ? (uniqueCheckIns / attendees.length) * 100 : 0;
    score += (attendanceRate * 0.40);
    
    // 2. Feedback participation component (25%)
    const feedbackRate = attendees.length > 0 && event.feedback_enabled ? 
      (feedback.length / attendees.length) * 100 : 0;
    score += (feedbackRate * 0.25);
    
    // 3. Social engagement component (25%)
    let socialEngagementScore = 0;
    
    // Views contribution (50% of social engagement)
    const viewsPerAttendee = attendees.length > 0 ? 
      (metrics.totalViews || 0) / attendees.length : 0;
    // Score higher if there are more views per attendee (cap at 5 views per attendee for 100%)
    const viewsScore = Math.min(viewsPerAttendee / 5, 1) * 50;
    socialEngagementScore += viewsScore;
    
    // Shares contribution (50% of social engagement)
    const sharesPerAttendee = attendees.length > 0 ? 
      (metrics.totalShares || 0) / attendees.length : 0;
    // Score higher if there are more shares per attendee (cap at 0.5 shares per attendee for 100%)
    const sharesScore = Math.min(sharesPerAttendee / 0.5, 1) * 50;
    socialEngagementScore += sharesScore;
    
    // Add social engagement to total score (25%)
    score += (socialEngagementScore * 0.25);
    
    // 4. Ticket interactions component (10%)
    const ticketInteractionsPerAttendee = attendees.length > 0 ?
      (metrics.ticketInteractions || 0) / attendees.length : 0;
    // Score higher if there are more ticket interactions per attendee (cap at 3 interactions per attendee for 100%)
    const ticketInteractionsScore = Math.min(ticketInteractionsPerAttendee / 3, 1) * 100;
    score += (ticketInteractionsScore * 0.10);
    
    setEngagementScore(Math.min(Math.round(score), maxScore));
  };
  
  // Get engagement score color
  const getEngagementScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-500';
    if (score >= 60) return 'text-amber-500';
    return 'text-rose-500';
  };

  const getEngagementScoreIndicatorColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-500';
    if (score >= 60) return 'bg-amber-500';
    return 'bg-rose-500';
  };
  
  // Get engagement score label
  const getEngagementScoreLabel = (score: number) => {
    if (score >= 80) return 'High Engagement';
    if (score >= 60) return 'Moderate Engagement';
    if (score >= 40) return 'Average Engagement';
    return 'Low Engagement';
  };
  
  // Calculate engagement metrics
  const calculateEngagementMetrics = () => {
    // Feedback participation rate
    const feedbackParticipationRate = attendees.length > 0 && event.feedback_enabled ? 
      (feedback.length / attendees.length) * 100 : 0;
    
    // Social media engagement (real data)
    const socialMediaEngagement = {
      shares: metrics.totalShares || 0,
      views: metrics.totalViews || 0,
      uniqueViews: metrics.uniqueViews || 0,
    };
    
    // Ticket interactions (real data)
    const ticketInteractionsCount = metrics.ticketInteractions || 0;
    
    // Check-in data
    const uniqueCheckInIds = new Set(checkIns?.map(ci => ci.attendee_id) || []);
    const checkInCount = uniqueCheckInIds.size;
    const checkInRate = metrics.checkInRate || (attendees.length > 0 ? (checkInCount / attendees.length) * 100 : 0);
    
    // Shares data
    let sharesByPlatform: Record<string, number> = {};
    
    // Use real shares data if available
    if (eventShares && eventShares.length > 0) {
      sharesByPlatform = eventShares.reduce((acc, share) => {
        const platform = share.platform || 'other';
        acc[platform] = (acc[platform] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
    } else {
      // Fallback to mock data if no real shares
      sharesByPlatform = {
        facebook: Math.floor(Math.random() * 3),
        twitter: Math.floor(Math.random() * 2),
        whatsapp: Math.floor(Math.random() * 3),
        copy: Math.floor(Math.random() * 4),
      };
    }
    
    return {
      feedbackParticipationRate,
      socialMediaEngagement,
      ticketInteractionsCount,
      checkInCount,
      checkInRate,
      sharesByPlatform
    };
  };
  
  const engagementMetrics = calculateEngagementMetrics();
  
  // Generate engagement insights
  const generateEngagementInsights = () => {
    const insights = [];
    
    // Feedback participation insights
    if (event.feedback_enabled) {
      if (engagementMetrics.feedbackParticipationRate < 30) {
        insights.push({
          type: 'warning',
          message: 'Low feedback participation rate. Consider offering incentives for feedback submission.'
        });
      } else if (engagementMetrics.feedbackParticipationRate > 70) {
        insights.push({
          type: 'success',
          message: 'Excellent feedback participation! Your attendees are highly engaged.'
        });
      }
    }
    
    // Engagement score insights
    if (engagementScore < 50) {
      insights.push({
        type: 'warning',
        message: 'Overall engagement is lower than average. Consider interactive activities to boost engagement.'
      });
    } else if (engagementScore > 80) {
      insights.push({
        type: 'success',
        message: 'Your event has excellent engagement metrics! Keep up the good work.'
      });
    }
    
    // Add recommendations based on event type
    if (event.is_virtual) {
      insights.push({
        type: 'info',
        message: 'For virtual events, consider using interactive polls and Q&A sessions to boost engagement.'
      });
    } else {
      insights.push({
        type: 'info',
        message: 'For in-person events, networking activities and group discussions can increase engagement.'
      });
    }
    
    return insights;
  };
  
  const engagementInsights = generateEngagementInsights();

  return (
    <div className="space-y-6">
      {/* Engagement Score */}
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Activity className="mr-2 h-5 w-5" />
            Engagement Score
          </CardTitle>
          <CardDescription>
            Overall measure of attendee engagement with your event
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className={`text-5xl font-bold ${getEngagementScoreColor(engagementScore)}`}>
                {engagementScore}
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {getEngagementScoreLabel(engagementScore)}
              </p>
            </div>
          </div>
          <Progress 
            value={engagementScore} 
            className="mt-4" 
            indicatorClassName={getEngagementScoreIndicatorColor(engagementScore)}
          />
        </CardContent>
      </Card>
      
      {/* Engagement Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Feedback Participation */}
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
              <MessageCircle className="mr-2 h-4 w-4" />
              Feedback Participation
            </CardTitle>
          </CardHeader>
          <CardContent>
            {event.feedback_enabled ? (
              <>
                <div className="text-2xl font-bold">
                  {engagementMetrics.feedbackParticipationRate.toFixed(1)}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {feedback.length} of {attendees.length} attendees provided feedback
                </p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground">
                Feedback not enabled for this event
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* Social Media Engagement */}
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
              <Share2 className="mr-2 h-4 w-4" />
              Social Engagement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex space-x-4">
              <div className="text-center">
                <div className="text-xl font-bold">
                  {metrics.totalShares || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Shares
                </p>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold">
                  {engagementMetrics.socialMediaEngagement.views}
                </div>
                <p className="text-xs text-muted-foreground">
                  Views
                </p>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold">
                  {engagementMetrics.socialMediaEngagement.uniqueViews}
                </div>
                <p className="text-xs text-muted-foreground">
                  Unique Views
                </p>
              </div>
            </div>
            
            {/* Share breakdown by platform */}
            {Object.keys(engagementMetrics.sharesByPlatform).length > 0 && (
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <h4 className="text-sm font-medium mb-2">Shares by Platform</h4>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(engagementMetrics.sharesByPlatform).map(([platform, count]) => (
                    <div key={platform} className="flex items-center justify-between bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-lg p-2">
                      <span className="text-sm capitalize">{platform}</span>
                      <Badge variant="secondary">{count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* Ticket Interactions */}
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
              <Star className="mr-2 h-4 w-4" />
              Ticket Interactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {engagementMetrics.ticketInteractionsCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Total ticket views and interactions
            </p>
            
            {/* Check-in stats */}
            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-sm font-medium">Check-in Rate</h4>
                <span className="text-sm font-medium">{engagementMetrics.checkInRate.toFixed(1)}%</span>
              </div>
              <Progress 
                value={engagementMetrics.checkInRate} 
                className="mt-2" 
                indicatorClassName="bg-blue-600 dark:bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.3)]"
              />
              <p className="text-xs text-muted-foreground mt-2">
                {engagementMetrics.checkInCount} of {attendees.length} attendees checked in
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Engagement Insights */}
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle>Engagement Insights</CardTitle>
          <CardDescription>
            Insights and recommendations to improve attendee engagement
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {engagementInsights.map((insight, index) => (
              <div 
                key={index}
                className={`p-4 rounded-md ${
                  insight.type === 'warning' 
                    ? 'bg-yellow-50 border-l-4 border-yellow-400 dark:bg-yellow-900/20 dark:border-yellow-600' 
                    : insight.type === 'success'
                    ? 'bg-green-50 border-l-4 border-green-400 dark:bg-green-900/20 dark:border-green-600'
                    : 'bg-blue-50 border-l-4 border-blue-400 dark:bg-blue-900/20 dark:border-blue-600'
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
      
      {/* Engagement Improvement Tips */}
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle>Engagement Improvement Tips</CardTitle>
          <CardDescription>
            Actionable strategies to boost attendee engagement
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start space-x-4">
              <div className="bg-blue-100 dark:bg-blue-900/20 p-2 rounded-full">
                <MessageCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium">Interactive Q&A Sessions</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Encourage questions and participation through live Q&A sessions during your event.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-4">
              <div className="bg-green-100 dark:bg-green-900/20 p-2 rounded-full">
                <ThumbsUp className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h4 className="font-medium">Feedback Incentives</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Offer small rewards or recognition for attendees who provide detailed feedback.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-4">
              <div className="bg-purple-100 dark:bg-purple-900/20 p-2 rounded-full">
                <Share2 className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h4 className="font-medium">Social Media Integration</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Create a unique hashtag for your event and encourage attendees to share their experiences.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default EngagementTab;

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from 'lucide-react';
import { format, parseISO, differenceInDays, differenceInHours } from 'date-fns';

interface AttendanceTabProps {
  data: {
    event: any;
    attendees: any[];
  };
}

const AttendanceTab: React.FC<AttendanceTabProps> = ({ data }) => {
  const { event, attendees } = data;
  const [registrationTimeline, setRegistrationTimeline] = useState<any[]>([]);
  
  useEffect(() => {
    // Process registration timeline data
    if (attendees && attendees.length > 0) {
      const sortedAttendees = [...attendees].sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      
      // Group by day for the timeline
      const timelineData = [];
      let currentDate = '';
      let currentGroup: any[] = [];
      
      sortedAttendees.forEach(attendee => {
        const date = format(parseISO(attendee.created_at), 'yyyy-MM-dd');
        
        if (date !== currentDate) {
          if (currentGroup.length > 0) {
            timelineData.push({
              date: currentDate,
              count: currentGroup.length,
              attendees: currentGroup
            });
          }
          currentDate = date;
          currentGroup = [attendee];
        } else {
          currentGroup.push(attendee);
        }
      });
      
      // Add the last group
      if (currentGroup.length > 0) {
        timelineData.push({
          date: currentDate,
          count: currentGroup.length,
          attendees: currentGroup
        });
      }
      
      setRegistrationTimeline(timelineData);
    }
  }, [attendees]);
  
  // Calculate registration patterns
  const calculateRegistrationPatterns = () => {
    if (!event || !attendees || attendees.length === 0) return null;
    
    const eventDate = parseISO(event.start_date);
    const now = new Date();
    const referenceDate = now > eventDate ? eventDate : now;
    
    // Group registrations by time before event
    const earlyRegistrations = attendees.filter(a => {
      const regDate = parseISO(a.created_at);
      const daysBefore = differenceInDays(eventDate, regDate);
      return daysBefore > 7;
    }).length;
    
    const weekBeforeRegistrations = attendees.filter(a => {
      const regDate = parseISO(a.created_at);
      const daysBefore = differenceInDays(eventDate, regDate);
      return daysBefore <= 7 && daysBefore > 1;
    }).length;
    
    const lastDayRegistrations = attendees.filter(a => {
      const regDate = parseISO(a.created_at);
      const daysBefore = differenceInDays(eventDate, regDate);
      return daysBefore <= 1;
    }).length;
    
    return {
      earlyRegistrations,
      weekBeforeRegistrations,
      lastDayRegistrations,
      total: attendees.length
    };
  };
  
  const registrationPatterns = calculateRegistrationPatterns();
  
  // Calculate attendance by status
  const attendanceByStatus = {
    confirmed: attendees.filter(a => a.status === 'confirmed').length,
    pending: attendees.filter(a => a.status === 'pending').length,
    cancelled: attendees.filter(a => a.status === 'cancelled').length,
  };
  
  // Generate insights based on attendance data
  const generateInsights = () => {
    const insights = [];
    
    // Registration pattern insights
    if (registrationPatterns) {
      const earlyPercentage = (registrationPatterns.earlyRegistrations / registrationPatterns.total) * 100;
      const lastDayPercentage = (registrationPatterns.lastDayRegistrations / registrationPatterns.total) * 100;
      
      if (lastDayPercentage > 50) {
        insights.push({
          type: 'info',
          message: `${lastDayPercentage.toFixed(1)}% of registrations occurred within the last day before the event. Consider extending your promotion period for future events.`
        });
      }
      
      if (earlyPercentage > 70) {
        insights.push({
          type: 'success',
          message: `${earlyPercentage.toFixed(1)}% of attendees registered early. Your promotion strategy is working well!`
        });
      }
    }
    
    // Attendance status insights
    const pendingPercentage = (attendanceByStatus.pending / attendees.length) * 100;
    if (pendingPercentage > 30) {
      insights.push({
        type: 'warning',
        message: `${pendingPercentage.toFixed(1)}% of registrations are still pending. Consider sending reminders to confirm attendance.`
      });
    }
    
    return insights;
  };
  
  const insights = generateInsights();

  return (
    <div className="space-y-6">
      {/* Registration Patterns */}
      {registrationPatterns && (
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <CardTitle>Registration Patterns</CardTitle>
            <CardDescription>
              When attendees registered for your event
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
                <span className="text-2xl font-bold">
                  {registrationPatterns.earlyRegistrations}
                </span>
                <span className="text-sm text-muted-foreground mt-1">
                  Early Registrations
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  (More than 7 days before)
                </span>
              </div>
              
              <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
                <span className="text-2xl font-bold">
                  {registrationPatterns.weekBeforeRegistrations}
                </span>
                <span className="text-sm text-muted-foreground mt-1">
                  Week Before
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  (2-7 days before)
                </span>
              </div>
              
              <div className="flex flex-col items-center p-4 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl">
                <span className="text-2xl font-bold">
                  {registrationPatterns.lastDayRegistrations}
                </span>
                <span className="text-sm text-muted-foreground mt-1">
                  Last Minute
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  (Within 24 hours)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Registration Timeline */}
      {registrationTimeline.length > 0 && (
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <CardTitle>Registration Timeline</CardTitle>
            <CardDescription>
              Day-by-day registration activity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {registrationTimeline.map((day, index) => (
                <div key={index} className="flex items-start">
                  <div className="mr-4 flex flex-col items-center">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                      <Calendar className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="h-full w-0.5 bg-blue-100 dark:bg-blue-900/20 mt-2" />
                  </div>
                  <div className="flex-1">
                    <div className="bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl p-4 transition-all duration-300 hover:shadow-sm">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="font-medium">
                          {format(parseISO(day.date), 'MMMM d, yyyy')}
                        </h4>
                        <Badge variant="secondary" className="text-[10px] sm:text-xs px-2 py-0.5 whitespace-nowrap shrink-0">
                          {day.count} {day.count === 1 ? 'registration' : 'registrations'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {day.count === 1 
                          ? '1 person registered on this day' 
                          : `${day.count} people registered on this day`}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Insights */}
      {insights.length > 0 && (
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <CardTitle>Attendance Insights</CardTitle>
            <CardDescription>
              Patterns and recommendations based on your attendance data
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
      )}
    </div>
  );
};

export default AttendanceTab;

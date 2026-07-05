import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageSquare, ThumbsUp, ThumbsDown, BarChart, Star } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface FeedbackTabProps {
  data: {
    event: any;
    attendees: any[];
    feedback: any[];
  };
}

const FeedbackTab: React.FC<FeedbackTabProps> = ({ data }) => {
  const { event, attendees, feedback } = data;
  const [feedbackQuestions, setFeedbackQuestions] = useState<any[]>([]);
  const [feedbackSummary, setFeedbackSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  useEffect(() => {
    const loadFeedbackDetails = async () => {
      if (!event?.feedback_enabled || !event?.feedback_form_id) return;
      
      setIsLoading(true);
      
      try {
        // Get feedback questions
        const { data: questions, error: questionsError } = await supabase
          .from('feedback_questions')
          .select('*')
          .eq('form_id', event.feedback_form_id)
          .order('display_order', { ascending: true });
          
        if (questionsError) throw questionsError;
        
        setFeedbackQuestions(questions || []);
        
        // Process feedback responses
        processFeedbackData(questions || [], feedback);
      } catch (error) {
        console.error('Error loading feedback details:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadFeedbackDetails();
  }, [event, feedback]);
  
  const processFeedbackData = (questions: any[], responses: any[]) => {
    if (!questions || questions.length === 0 || !responses || responses.length === 0) {
      setFeedbackSummary(null);
      return;
    }
    
    // Group responses by question
    const responsesByQuestion = questions.map(question => {
      const questionResponses = responses.filter(r => r.question_id === question.id);
      
      // Process based on question type
      let summary = null;
      
      switch (question.question_type) {
        case 'rating':
          // Calculate average rating
          const ratings = questionResponses.map(r => parseInt(r.response_value)).filter(r => !isNaN(r));
          const avgRating = ratings.length > 0 ? 
            ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0;
          
          // Calculate rating distribution
          const distribution = [1, 2, 3, 4, 5].map(rating => {
            return {
              rating,
              count: ratings.filter(r => r === rating).length,
              percentage: ratings.length > 0 ? 
                (ratings.filter(r => r === rating).length / ratings.length) * 100 : 0
            };
          });
          
          summary = {
            type: 'rating',
            average: avgRating,
            distribution,
            responses: questionResponses.length
          };
          break;
          
        case 'multiple_choice':
          // Calculate option distribution
          const options = question.options || [];
          const optionCounts = options.map(option => {
            const count = questionResponses.filter(r => r.response_value === option).length;
            return {
              option,
              count,
              percentage: questionResponses.length > 0 ? 
                (count / questionResponses.length) * 100 : 0
            };
          });
          
          summary = {
            type: 'multiple_choice',
            options: optionCounts,
            responses: questionResponses.length
          };
          break;
          
        case 'text':
          // Just collect text responses
          const textResponses = questionResponses.map(r => r.response_value).filter(Boolean);
          
          summary = {
            type: 'text',
            responses: textResponses.length,
            values: textResponses
          };
          break;
          
        case 'yes_no':
          const yesCount = questionResponses.filter(r => r.response_value === 'yes').length;
          const noCount = questionResponses.filter(r => r.response_value === 'no').length;
          
          summary = {
            type: 'yes_no',
            yes: {
              count: yesCount,
              percentage: questionResponses.length > 0 ? 
                (yesCount / questionResponses.length) * 100 : 0
            },
            no: {
              count: noCount,
              percentage: questionResponses.length > 0 ? 
                (noCount / questionResponses.length) * 100 : 0
            },
            responses: questionResponses.length
          };
          break;
          
        default:
          summary = {
            type: 'unknown',
            responses: questionResponses.length
          };
      }
      
      return {
        question,
        summary
      };
    });
    
    // Calculate overall satisfaction (if we have rating questions)
    const ratingQuestions = responsesByQuestion.filter(q => q.question.question_type === 'rating');
    const overallSatisfaction = ratingQuestions.length > 0 ?
      ratingQuestions.reduce((sum, q) => sum + q.summary.average, 0) / ratingQuestions.length : null;
    
    // Calculate participation rate
    const participationRate = attendees.length > 0 ?
      (responses.length / attendees.length) * 100 : 0;
    
    setFeedbackSummary({
      responsesByQuestion,
      overallSatisfaction,
      participationRate,
      totalResponses: responses.length
    });
  };
  
  // Generate insights based on feedback data
  const generateFeedbackInsights = () => {
    if (!feedbackSummary) return [];
    
    const insights = [];
    
    // Participation insights
    if (feedbackSummary.participationRate < 30) {
      insights.push({
        type: 'warning',
        message: 'Low feedback participation rate. Consider sending reminders or offering incentives for feedback.'
      });
    } else if (feedbackSummary.participationRate > 70) {
      insights.push({
        type: 'success',
        message: 'Excellent feedback participation rate! Your attendees are highly engaged.'
      });
    }
    
    // Satisfaction insights
    if (feedbackSummary.overallSatisfaction !== null) {
      if (feedbackSummary.overallSatisfaction < 3) {
        insights.push({
          type: 'warning',
          message: 'Overall satisfaction is below average. Review detailed feedback to identify improvement areas.'
        });
      } else if (feedbackSummary.overallSatisfaction >= 4.5) {
        insights.push({
          type: 'success',
          message: 'Excellent satisfaction ratings! Your event was very well received.'
        });
      }
    }
    
    // Question-specific insights
    feedbackSummary.responsesByQuestion.forEach(item => {
      const { question, summary } = item;
      
      if (summary.type === 'rating' && summary.average < 3) {
        insights.push({
          type: 'warning',
          message: `Low rating for "${question.question_text}". Consider improvements in this area.`
        });
      }
      
      if (summary.type === 'yes_no' && question.question_text.toLowerCase().includes('recommend') && summary.yes.percentage < 50) {
        insights.push({
          type: 'warning',
          message: 'Less than half of respondents would recommend this event. Consider gathering more detailed feedback.'
        });
      }
    });
    
    return insights;
  };
  
  const feedbackInsights = feedbackSummary ? generateFeedbackInsights() : [];

  if (!event?.feedback_enabled) {
    return (
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle>Feedback Not Enabled</CardTitle>
          <CardDescription>
            Feedback collection is not enabled for this event
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Enable feedback collection in event settings to gather attendee feedback and view analytics.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
          </CardHeader>
          <CardContent>
            <div className="h-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!feedbackSummary || feedbackSummary.totalResponses === 0) {
    return (
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle>No Feedback Data</CardTitle>
          <CardDescription>
            No feedback responses have been collected yet
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Encourage your attendees to submit feedback to see analytics here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Feedback Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
              <MessageSquare className="mr-2 h-4 w-4" />
              Response Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feedbackSummary.participationRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {feedbackSummary.totalResponses} of {attendees.length} attendees
            </p>
            <Progress 
              value={feedbackSummary.participationRate} 
              className="mt-3" 
              indicatorClassName="bg-blue-600 dark:bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.3)]"
            />
          </CardContent>
        </Card>
        
        {feedbackSummary.overallSatisfaction !== null && (
          <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
                <Star className="mr-2 h-4 w-4" />
                Overall Satisfaction
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center">
                <div className="text-2xl font-bold mr-2">
                  {feedbackSummary.overallSatisfaction.toFixed(1)}
                </div>
                <div className="text-sm text-muted-foreground">
                  / 5
                </div>
              </div>
              <div className="flex items-center mt-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Star
                    key={rating}
                    className={`h-4 w-4 ${
                      rating <= Math.round(feedbackSummary.overallSatisfaction)
                        ? 'text-yellow-400 fill-yellow-400'
                        : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
              <BarChart className="mr-2 h-4 w-4" />
              Total Questions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feedbackQuestions.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {feedbackSummary.totalResponses} total responses
            </p>
          </CardContent>
        </Card>
      </div>
      
      {/* Feedback Insights */}
      {feedbackInsights.length > 0 && (
        <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
          <CardHeader>
            <CardTitle>Feedback Insights</CardTitle>
            <CardDescription>
              Key takeaways from attendee feedback
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {feedbackInsights.map((insight, index) => (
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
      
      {/* Question-by-Question Feedback */}
      <Card className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50">
        <CardHeader>
          <CardTitle>Question Analysis</CardTitle>
          <CardDescription>
            Detailed breakdown of responses by question
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-8">
            {feedbackSummary.responsesByQuestion.map((item, index) => {
              const { question, summary } = item;
              
              return (
                <div key={index} className="border-b border-gray-200 dark:border-gray-700 pb-6 last:border-0 last:pb-0">
                  <h4 className="font-medium mb-2 flex items-center">
                    <Badge variant="outline" className="mr-2">Q{index + 1}</Badge>
                    {question.question_text}
                  </h4>
                  
                  {/* Rating Question */}
                  {summary.type === 'rating' && (
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center">
                        <div className="text-xl font-semibold mr-2">
                          {summary.average.toFixed(1)}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          / 5
                        </div>
                        <div className="ml-2 text-sm text-muted-foreground">
                          ({summary.responses} responses)
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        {summary.distribution.map((dist) => (
                          <div key={dist.rating} className="flex items-center">
                            <div className="w-8 text-sm font-medium">{dist.rating}</div>
                            <div className="flex-1 mx-2">
                              <Progress 
                                value={dist.percentage} 
                                className="h-1.5 bg-slate-100 dark:bg-slate-800"
                                indicatorClassName="bg-blue-600 dark:bg-blue-500"
                              />
                            </div>
                            <div className="w-12 text-sm text-muted-foreground text-right">
                              {dist.count}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Multiple Choice Question */}
                  {summary.type === 'multiple_choice' && (
                    <div className="mt-4 space-y-3">
                      <div className="text-sm text-muted-foreground">
                        {summary.responses} responses
                      </div>
                      
                      <div className="space-y-2">
                        {summary.options.map((option, i) => (
                          <div key={i} className="flex items-center">
                            <div className="w-24 text-sm font-medium truncate">{option.option}</div>
                            <div className="flex-1 mx-2">
                              <Progress 
                                value={option.percentage} 
                                className="h-1.5 bg-slate-100 dark:bg-slate-800"
                                indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                              />
                            </div>
                            <div className="w-20 text-xs text-muted-foreground text-right">
                              {option.count} ({option.percentage.toFixed(1)}%)
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Yes/No Question */}
                  {summary.type === 'yes_no' && (
                    <div className="mt-4">
                      <div className="text-sm text-muted-foreground mb-3">
                        {summary.responses} responses
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-green-50/50 dark:bg-green-900/10 backdrop-blur-sm p-4 rounded-xl text-center border border-green-200/50 dark:border-green-700/50">
                          <div className="flex items-center justify-center mb-2">
                            <ThumbsUp className="h-5 w-5 text-green-500" />
                          </div>
                          <div className="text-xl font-bold text-green-600 dark:text-green-400">
                            {summary.yes.percentage.toFixed(1)}%
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {summary.yes.count} responses
                          </div>
                        </div>
                        
                        <div className="bg-red-50/50 dark:bg-red-900/10 backdrop-blur-sm p-4 rounded-xl text-center border border-red-200/50 dark:border-red-700/50">
                          <div className="flex items-center justify-center mb-2">
                            <ThumbsDown className="h-5 w-5 text-red-500" />
                          </div>
                          <div className="text-xl font-bold text-red-600 dark:text-red-400">
                            {summary.no.percentage.toFixed(1)}%
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {summary.no.count} responses
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {/* Text Question */}
                  {summary.type === 'text' && (
                    <div className="mt-4">
                      <div className="text-sm text-muted-foreground mb-3">
                        {summary.responses} responses
                      </div>
                      
                      {summary.values.length > 0 ? (
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {summary.values.slice(0, 5).map((text, i) => (
                            <div key={i} className="bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm p-3 rounded-xl text-sm border border-gray-200/50 dark:border-gray-700/50">
                              "{text}"
                            </div>
                          ))}
                          {summary.values.length > 5 && (
                            <div className="text-sm text-muted-foreground text-center">
                              + {summary.values.length - 5} more responses
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground">
                          No text responses provided
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FeedbackTab;

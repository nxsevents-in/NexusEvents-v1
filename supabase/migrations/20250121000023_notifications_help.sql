-- Notifications & Communication Help Articles
-- This migration adds comprehensive help articles for notification system and communication features

INSERT INTO public.help_articles (title, slug, content, excerpt, category, tags, order_index) VALUES
(
    'Notifications & Communication',
    'notifications-communication',
    '# Notifications & Communication

NexusEvents provides a comprehensive notification system to keep you informed about events, updates, and important activities.

## Notification System Overview

### Types of Notifications
- **Event Notifications**: Event updates, reminders, changes
- **Registration Notifications**: Registration confirmations, updates
- **Payment Notifications**: Payment status, verification updates
- **Social Notifications**: Friend activities, community updates
- **System Notifications**: Platform updates, maintenance alerts

### Notification Channels
- **In-App Notifications**: Notifications within the platform
- **Email Notifications**: Email alerts and updates
- **Push Notifications**: Mobile push notifications
- **SMS Notifications**: Text message alerts (if available)

### Notification Priority
- **High Priority**: Critical updates, payment issues
- **Medium Priority**: Event reminders, registration updates
- **Low Priority**: General updates, social activities

## Managing Notifications

### Notification Settings
- **Email Preferences**: Control email notification types
- **Push Notifications**: Manage mobile push notifications
- **In-App Notifications**: Control in-app notification display
- **Frequency Settings**: Set notification frequency

### Notification Categories
- **Event Updates**: Event changes, cancellations, updates
- **Registration**: Registration confirmations, reminders
- **Payments**: Payment status, verification updates
- **Social**: Friend activities, community updates
- **System**: Platform updates, maintenance alerts

### Notification Timing
- **Immediate**: Critical updates sent immediately
- **Daily Digest**: Daily summary of notifications
- **Weekly Summary**: Weekly notification summary
- **Custom Schedule**: Set your preferred timing

## Event Notifications

### Event Creation
- **Confirmation**: Event creation confirmation
- **Publishing Status**: Event publishing status updates
- **Approval Notifications**: Event approval status
- **Rejection Notifications**: Event rejection with reasons

### Event Updates
- **Date Changes**: Event date/time changes
- **Location Changes**: Event location updates
- **Capacity Updates**: Capacity limit changes
- **Cancellation Alerts**: Event cancellation notifications

### Event Reminders
- **Registration Reminders**: Remind users to register
- **Event Reminders**: Remind attendees about upcoming events
- **Payment Reminders**: Remind about pending payments
- **Check-in Reminders**: Remind about event check-in

## Registration Notifications

### Registration Process
- **Confirmation**: Registration confirmation
- **Payment Required**: Payment requirement notifications
- **Waitlist Status**: Waitlist position updates
- **Approval Status**: Registration approval/rejection

### Registration Updates
- **Status Changes**: Registration status updates
- **Payment Updates**: Payment status changes
- **Verification Updates**: Payment verification status
- **Cancellation**: Registration cancellation confirmations

### Attendee Management
- **Capacity Reached**: Event capacity notifications
- **Waitlist Promotion**: Promotion from waitlist
- **Registration Cancellation**: Cancellation confirmations
- **Refund Notifications**: Refund status updates

## Payment Notifications

### Payment Status
- **Payment Received**: Payment confirmation
- **Payment Pending**: Pending payment reminders
- **Payment Failed**: Failed payment notifications
- **Payment Verification**: Verification status updates

### Payment Issues
- **Verification Required**: Manual verification needed
- **Payment Rejected**: Payment rejection notifications
- **Refund Process**: Refund status updates
- **Payment Support**: Payment issue resolution

### Payment Security
- **Suspicious Activity**: Suspicious payment alerts
- **Fraud Prevention**: Fraud prevention notifications
- **Security Updates**: Payment security updates
- **Account Protection**: Account security alerts

## Social Notifications

### Friend Activities
- **Friend Registration**: Friends registering for events
- **Event Sharing**: Friends sharing events
- **Activity Updates**: Friend activity notifications
- **Connection Requests**: New connection requests

### Community Updates
- **Community Events**: New community events
- **Trending Events**: Popular events in your area
- **Interest Updates**: Updates in your interest areas
- **Community Alerts**: Important community announcements

### Networking
- **Connection Suggestions**: Suggested connections
- **Networking Opportunities**: Networking event notifications
- **Professional Updates**: Professional development opportunities
- **Collaboration Requests**: Collaboration opportunities

## System Notifications

### Platform Updates
- **Feature Updates**: New feature announcements
- **System Maintenance**: Maintenance notifications
- **Bug Fixes**: Bug fix announcements
- **Performance Updates**: Performance improvement notifications

### Security Alerts
- **Security Updates**: Security update notifications
- **Account Security**: Account security alerts
- **Privacy Updates**: Privacy policy updates
- **Data Protection**: Data protection notifications

### Service Notifications
- **Service Status**: Service status updates
- **Outage Notifications**: Service outage alerts
- **Recovery Updates**: Service recovery notifications
- **Support Updates**: Support system updates

## Notification Preferences

### Email Settings
- **Email Frequency**: Set email notification frequency
- **Email Types**: Choose which emails to receive
- **Email Format**: Select email format preferences
- **Unsubscribe Options**: Easy unsubscribe options

### Push Notifications
- **Mobile Alerts**: Enable/disable mobile notifications
- **Alert Types**: Choose notification types
- **Sound Settings**: Customize notification sounds
- **Vibration Settings**: Set vibration preferences

### In-App Notifications
- **Display Settings**: Control notification display
- **Duration Settings**: Set notification display duration
- **Position Settings**: Choose notification position
- **Auto-Dismiss**: Set auto-dismiss preferences

## Communication Features

### Direct Messaging
- **Host Communication**: Message event hosts
- **Attendee Messaging**: Message event attendees
- **Group Messages**: Send group messages
- **Message History**: View message history

### Event Communication
- **Event Announcements**: Send event announcements
- **Attendee Updates**: Update all attendees
- **Important Alerts**: Send important alerts
- **Reminder Messages**: Send reminder messages

### Community Communication
- **Community Posts**: Share community posts
- **Discussion Forums**: Participate in discussions
- **Help Requests**: Request community help
- **Feedback Sharing**: Share feedback and suggestions

## Notification Management

### Reading Notifications
- **Mark as Read**: Mark notifications as read
- **Bulk Actions**: Perform bulk actions on notifications
- **Filter Notifications**: Filter by type, date, priority
- **Search Notifications**: Search through notifications

### Notification History
- **View History**: View notification history
- **Export Notifications**: Export notification data
- **Archive Notifications**: Archive old notifications
- **Delete Notifications**: Delete unwanted notifications

### Notification Analytics
- **Notification Stats**: View notification statistics
- **Engagement Metrics**: Track notification engagement
- **Response Rates**: Monitor response rates
- **Effectiveness Analysis**: Analyze notification effectiveness

## Troubleshooting

### Common Issues
- **Notifications Not Received**: Check notification settings
- **Too Many Notifications**: Adjust notification frequency
- **Wrong Notifications**: Update notification preferences
- **Technical Issues**: Contact technical support

### Solutions
- **Check Settings**: Verify notification settings
- **Update Preferences**: Modify notification preferences
- **Clear Cache**: Clear browser/app cache
- **Contact Support**: Get technical assistance

### Support Options
- **Help Documentation**: Check help articles
- **Community Forums**: Ask community for help
- **Email Support**: Contact support team
- **Live Chat**: Get real-time assistance

## Best Practices

### Notification Management
- **Regular Review**: Regularly review notification settings
- **Customize Preferences**: Customize to your needs
- **Avoid Overload**: Prevent notification overload
- **Stay Informed**: Stay informed about important updates

### Communication Etiquette
- **Respectful Communication**: Communicate respectfully
- **Clear Messages**: Send clear, concise messages
- **Timely Responses**: Respond to messages promptly
- **Professional Tone**: Maintain professional tone

### Privacy Protection
- **Control Sharing**: Control what information is shared
- **Review Settings**: Regularly review privacy settings
- **Secure Communication**: Use secure communication methods
- **Data Awareness**: Be aware of data sharing practices',
    'Complete guide to managing notifications and communication on NexusEvents',
    'notifications',
    ARRAY['notifications', 'communication', 'settings', 'preferences'],
    10
),
(
    'Event Discovery & Search',
    'event-discovery-search',
    '# Event Discovery & Search

Discover events that match your interests and preferences using NexusEvents powerful search and discovery features.

## Event Discovery Features

### Browse Events
- **All Events**: Browse all available events
- **Category Filter**: Filter by event categories
- **Location Filter**: Filter by location
- **Date Filter**: Filter by event date

### Search Functionality
- **Keyword Search**: Search by event title, description
- **Advanced Search**: Use advanced search filters
- **Saved Searches**: Save frequently used searches
- **Search History**: View recent searches

### Personalized Discovery
- **Interest-Based**: Events matching your interests
- **Location-Based**: Events near your location
- **Time-Based**: Events happening soon
- **Popular Events**: Trending events in your area

## Search Filters

### Basic Filters
- **Category**: Filter by event category
- **Location**: Filter by city, state, or region
- **Date Range**: Filter by event date
- **Price Range**: Filter by ticket price

### Advanced Filters
- **Event Type**: Online, offline, or hybrid
- **Capacity**: Limited or unlimited capacity
- **Registration Status**: Open, closed, or waitlist
- **Payment Type**: Free or paid events

### Custom Filters
- **Host**: Filter by specific event hosts
- **Tags**: Filter by event tags
- **Language**: Filter by event language
- **Accessibility**: Filter by accessibility features

## Discovery Algorithms

### Interest Matching
- **Interest Analysis**: Analyze your interests
- **Event Matching**: Match events to your interests
- **Relevance Scoring**: Score event relevance
- **Personalization**: Personalize recommendations

### Location Intelligence
- **Geographic Matching**: Match events by location
- **Distance Calculation**: Calculate event distances
- **Travel Time**: Estimate travel time to events
- **Local Recommendations**: Recommend local events

### Time Optimization
- **Schedule Analysis**: Analyze your schedule
- **Time Conflicts**: Identify schedule conflicts
- **Optimal Timing**: Suggest optimal event times
- **Reminder Scheduling**: Schedule event reminders

## Search Results

### Result Display
- **List View**: Display events in list format
- **Grid View**: Display events in grid format
- **Map View**: Display events on map
- **Calendar View**: Display events in calendar format

### Result Sorting
- **Relevance**: Sort by relevance to your interests
- **Date**: Sort by event date
- **Distance**: Sort by distance from your location
- **Popularity**: Sort by event popularity

### Result Filtering
- **Price Filter**: Filter by price range
- **Date Filter**: Filter by date range
- **Category Filter**: Filter by category
- **Type Filter**: Filter by event type

## Event Recommendations

### Personalized Recommendations
- **Interest-Based**: Based on your interests
- **Behavior-Based**: Based on your behavior
- **Social-Based**: Based on friends'' activities
- **Location-Based**: Based on your location

### Trending Events
- **Popular Events**: Most popular events
- **Trending Categories**: Trending event categories
- **Viral Events**: Events gaining popularity
- **Featured Events**: Platform featured events

### New Discoveries
- **Similar Events**: Events similar to ones you''ve attended
- **New Categories**: New event categories
- **Emerging Trends**: Emerging event trends
- **Hidden Gems**: Lesser-known quality events

## Search Tips

### Effective Searching
- **Use Keywords**: Use specific keywords
- **Combine Filters**: Combine multiple filters
- **Save Searches**: Save useful searches
- **Refine Results**: Refine search results

### Search Optimization
- **Broad Searches**: Start with broad searches
- **Narrow Down**: Gradually narrow down results
- **Try Variations**: Try different search terms
- **Use Synonyms**: Use synonyms for better results

### Advanced Techniques
- **Boolean Search**: Use AND, OR, NOT operators
- **Phrase Search**: Use quotes for exact phrases
- **Wildcard Search**: Use asterisks for partial matches
- **Exclude Terms**: Use minus sign to exclude terms

## Discovery Features

### Event Categories
- **Arts and Culture**: Art, music, theater, museums
- **Business**: Networking, entrepreneurship, professional development
- **Education**: Learning, workshops, courses
- **Entertainment**: Movies, games, shows, performances
- **Family and Kids**: Family-friendly activities
- **Food and Drink**: Restaurants, cooking, wine tasting
- **Hobbies**: Sports, crafts, outdoor activities
- **Lifestyle**: Fashion, wellness, personal development
- **Social**: Meetups, parties, community events
- **Sports**: Fitness, athletics, competitions
- **Technology**: Tech events, coding, innovation
- **Travel**: Tourism, adventure, exploration

### Event Types
- **Online Events**: Virtual events conducted online
- **Offline Events**: In-person events at physical locations
- **Hybrid Events**: Combination of online and offline
- **Recurring Events**: Events that repeat regularly

### Event Formats
- **Conferences**: Large professional gatherings
- **Workshops**: Interactive learning sessions
- **Meetups**: Informal social gatherings
- **Seminars**: Educational presentations
- **Webinars**: Online educational sessions
- **Networking**: Professional networking events

## Mobile Discovery

### Mobile Features
- **Mobile Search**: Optimized mobile search
- **Location Services**: Use GPS for location-based search
- **Push Notifications**: Get event notifications
- **Offline Access**: Access saved events offline

### Mobile Optimization
- **Touch Interface**: Optimized for touch interaction
- **Fast Loading**: Quick loading on mobile networks
- **Responsive Design**: Works on all mobile devices
- **Battery Optimization**: Optimized for battery life

### Mobile Tips
- **Use Location**: Enable location services
- **Save Events**: Save interesting events
- **Set Reminders**: Set event reminders
- **Share Events**: Share events with friends

## Troubleshooting

### Common Issues
- **Search Not Working**: Check internet connection
- **No Results**: Try different search terms
- **Slow Loading**: Check network connection
- **Wrong Results**: Refine search filters

### Solutions
- **Refresh Page**: Reload the search page
- **Clear Cache**: Clear browser cache
- **Try Different Terms**: Use alternative search terms
- **Contact Support**: Get technical assistance

### Support Options
- **Help Documentation**: Check help articles
- **Community Forums**: Ask community for help
- **Email Support**: Contact support team
- **Live Chat**: Get real-time assistance

## Best Practices

### Search Strategy
- **Start Broad**: Begin with broad searches
- **Use Filters**: Use available filters effectively
- **Save Results**: Save useful search results
- **Regular Search**: Search regularly for new events

### Discovery Habits
- **Explore Categories**: Explore different event categories
- **Try New Things**: Try events outside your comfort zone
- **Follow Trends**: Follow trending events and categories
- **Connect with Others**: Connect with other event-goers

### Organization
- **Save Favorites**: Save interesting events
- **Create Lists**: Create event lists by category
- **Set Reminders**: Set reminders for important events
- **Track History**: Track your event history',
    'Complete guide to discovering and searching for events on NexusEvents',
    'discovery',
    ARRAY['search', 'discovery', 'recommendations', 'filters'],
    11
);


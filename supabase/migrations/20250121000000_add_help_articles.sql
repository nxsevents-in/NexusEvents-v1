-- Create help_articles table
CREATE TABLE IF NOT EXISTS public.help_articles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    content TEXT NOT NULL,
    excerpt TEXT,
    category TEXT NOT NULL DEFAULT 'general',
    tags TEXT[] DEFAULT '{}',
    is_published BOOLEAN DEFAULT true,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_help_articles_slug ON public.help_articles(slug);
CREATE INDEX IF NOT EXISTS idx_help_articles_category ON public.help_articles(category);
CREATE INDEX IF NOT EXISTS idx_help_articles_published ON public.help_articles(is_published);

-- Enable RLS
ALTER TABLE public.help_articles ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Help articles are viewable by everyone" ON public.help_articles
    FOR SELECT USING (is_published = true);

CREATE POLICY "Help articles are manageable by admins" ON public.help_articles
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.is_admin = true
        )
    );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_help_articles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_help_articles_updated_at
    BEFORE UPDATE ON public.help_articles
    FOR EACH ROW
    EXECUTE FUNCTION update_help_articles_updated_at();

-- Insert comprehensive help articles
INSERT INTO public.help_articles (title, slug, content, excerpt, category, tags, order_index) VALUES
(
    'Creating an Event',
    'creating-an-event',
    '# Creating an Event

Creating an event on NexusEvents is quick and easy. This guide will walk you through the process step by step.

## Getting Started

You can create events on NexusEvents using:

- **Website:** Go to the Create Event page or click "Create Event" from your dashboard
- **Mobile App:** Tap the "+" button in the NexusEvents mobile app

When you create an event as a host, it will automatically be added to your calendar so you never miss your own events.

## Basic Event Information

When creating an event, you''ll start with the essential details:

### Event Title
Enter a clear, descriptive title for your event. This will be the main headline that guests see when browsing events.

### Date and Time
Select the date and time for your event. You can also set up recurring events if needed.

### Location
Choose whether your event is in-person, virtual, or hybrid. For in-person events, you can add the address or venue details.

### Description
Write a detailed description of your event. Include what guests can expect, any requirements, and other important information.

## Advanced Settings

### Capacity
Set a maximum number of attendees for your event. Leave unlimited if you don''t want to restrict attendance.

### Registration Settings
Configure whether registration is required, if you want to collect additional information from attendees, and set up waitlists if needed.

### Privacy
Choose whether your event is public (visible to everyone) or private (invitation only).

### Custom Fields
Add custom questions to collect specific information from attendees:
- Dietary preferences
- T-shirt sizes
- Special requirements
- Survey questions

## Publishing Your Event

Once you''ve filled in all the details, click "Create Event" to publish it. Your event will be live and ready for guests to discover and register!',
    'Learn how to create and set up your first event on NexusEvents',
    'events',
    ARRAY['events', 'creation', 'getting-started'],
    1
),
(
    'Event Registration Process',
    'event-registration-process',
    '# Event Registration Process

What happens when a guest registers for your event? Let''s walk through the flow.

## Registration Flow

### 1. Guest Discovers Event
Guests can find your event through:
- Browse page
- Direct link sharing
- Social media promotion
- Search functionality

### 2. Registration Form
When a guest clicks "Register", they''ll see a form with:
- Event details summary
- Registration fields (name, email, etc.)
- Any custom fields you''ve added
- Terms and conditions (if applicable)

### 3. Confirmation
After successful registration:
- Guest receives confirmation email
- QR code ticket is generated
- Event is added to their calendar
- Host receives notification

## Managing Registrations

### Host Dashboard
As an event host, you can:
- View all registrations
- Export attendee list
- Send messages to attendees
- Check in guests at the event

### Guest Management
- Approve/decline registrations
- Add guests to waitlist
- Cancel registrations if needed

## Registration Settings

### Custom Fields
Add custom questions to collect specific information:
- Dietary preferences
- T-shirt sizes
- Special requirements
- Survey questions

### Waitlist Management
When your event reaches capacity:
- New registrations go to waitlist
- Automatic notifications when spots open
- Easy promotion from waitlist

### Privacy Controls
- Public events: Visible to everyone
- Private events: Invitation only
- Hidden location: Only shared with approved guests',
    'What happens when a guest registers for your event? Let''s walk through the flow.',
    'events',
    ARRAY['registration', 'guests', 'process'],
    2
),
(
    'QR Code Integration',
    'qr-code-integration',
    '# QR Code Integration

NexusEvents provides QR codes for easy event check-ins and ticket validation.

## How QR Codes Work

### Automatic Generation
Every registration automatically generates a unique QR code that contains:
- Attendee information
- Event details
- Registration timestamp
- Security verification

### QR Code Features
- **Unique per attendee:** Each guest gets their own QR code
- **Secure:** Encrypted data prevents tampering
- **Offline capable:** Works without internet connection
- **Fast scanning:** Optimized for quick check-ins

## Using QR Codes

### For Hosts
1. **Check-in Process:**
   - Open the QR scanner in your event management dashboard
   - Scan attendee QR codes at the event entrance
   - Real-time attendance tracking
   - Automatic confirmation emails

2. **Benefits:**
   - No manual attendance tracking
   - Prevents duplicate check-ins
   - Instant guest verification
   - Professional check-in experience

### For Attendees
1. **Access Your Ticket:**
   - QR code available in confirmation email
   - Accessible through your profile
   - Can be saved to phone wallet

2. **At the Event:**
   - Present QR code for check-in
   - No need to print tickets
   - Quick and contactless entry

## Security Features

### Anti-Fraud Measures
- Unique codes per registration
- Time-based validation
- Encryption prevents copying
- Audit trail for all scans

### Privacy Protection
- QR codes don''t contain sensitive personal data
- Temporary validity for security
- Secure transmission protocols',
    'NexusEvents provides QR codes for easy event check-ins and ticket validation.',
    'events',
    ARRAY['qr-codes', 'check-in', 'tickets'],
    3
),
(
    'Custom Fields for Events',
    'custom-fields-for-events',
    '# Custom Fields for Events

Add custom questions to collect specific information from your event attendees.

## Setting Up Custom Fields

### Creating Custom Fields
1. Go to your event management page
2. Click on "Custom Fields" section
3. Add new fields with these options:
   - **Text:** Short text responses
   - **Long Text:** Extended responses
   - **Multiple Choice:** Select from options
   - **Checkbox:** Yes/No questions
   - **Number:** Numeric responses

### Field Types and Uses

#### Text Fields
- **Name tags:** "What name should appear on your name tag?"
- **Dietary restrictions:** "Any dietary restrictions we should know about?"
- **Special requests:** "Any special accommodations needed?"

#### Multiple Choice
- **T-shirt sizes:** Small, Medium, Large, XL, XXL
- **Experience level:** Beginner, Intermediate, Advanced
- **Transportation:** Driving, Public Transit, Walking

#### Checkboxes
- **Newsletter signup:** "Subscribe to our newsletter"
- **Photo consent:** "I agree to be photographed"
- **Terms acceptance:** "I agree to the event terms"

## Managing Responses

### Viewing Responses
- Access all responses in your event dashboard
- Filter and search through responses
- Export data for analysis

### Using Responses
- Print name tags with custom information
- Plan catering based on dietary preferences
- Group attendees by experience level
- Send targeted communications

## Best Practices

### Keep It Simple
- Limit to 5-7 custom fields per event
- Use clear, concise questions
- Make required fields obvious

### Privacy Considerations
- Only ask for necessary information
- Clearly explain how data will be used
- Respect attendee privacy preferences

### Testing
- Test your form before publishing
- Ensure all field types work correctly
- Verify data is collected properly',
    'Add custom fields to collect specific information from your event attendees.',
    'events',
    ARRAY['custom-fields', 'registration', 'forms'],
    4
),
(
    'Event Management Dashboard',
    'event-management-dashboard',
    '# Event Management Dashboard

Your comprehensive hub for managing all aspects of your events.

## Dashboard Overview

### Key Metrics
- **Total Registrations:** Current attendee count
- **Capacity Status:** Available spots remaining
- **Check-in Rate:** Percentage of attendees checked in
- **Revenue:** Total ticket sales (if applicable)

### Quick Actions
- **Pause Registration:** Temporarily stop new registrations
- **Export Attendee List:** Download CSV or Excel file
- **Send Message:** Communicate with all attendees
- **QR Scanner:** Check in guests at the event

## Attendee Management

### Viewing Attendees
- **List View:** See all attendees in a table format
- **Search:** Find specific attendees quickly
- **Filter:** Sort by registration date, status, or custom fields
- **Export:** Download attendee data for external use

### Individual Attendee Actions
- **View Details:** See full registration information
- **Check In:** Mark attendee as present
- **Send Message:** Contact individual attendee
- **Cancel Registration:** Remove attendee from event

### Bulk Actions
- **Select Multiple:** Choose several attendees at once
- **Bulk Check-in:** Check in multiple attendees
- **Bulk Message:** Send message to selected attendees
- **Bulk Export:** Download data for selected attendees

## Event Settings

### Basic Information
- **Edit Event Details:** Update title, description, date/time
- **Change Location:** Update venue or virtual meeting link
- **Modify Capacity:** Increase or decrease attendee limit

### Advanced Settings
- **Privacy Controls:** Make event public or private
- **Registration Settings:** Enable/disable registration
- **Custom Fields:** Add or modify registration questions
- **Host Management:** Add or remove event co-hosts

## Analytics and Insights

### Registration Analytics
- **Registration Timeline:** See when people registered
- **Source Tracking:** Learn how people found your event
- **Drop-off Analysis:** Identify where people abandon registration

### Attendance Insights
- **Check-in Patterns:** See when people arrive
- **No-show Rate:** Track attendance vs. registration
- **Guest Feedback:** View post-event responses

## Communication Tools

### Messaging Features
- **Announcements:** Send updates to all attendees
- **Targeted Messages:** Contact specific groups
- **Automated Reminders:** Set up pre-event notifications

### Integration Options
- **Email Integration:** Connect with your email provider
- **Calendar Sync:** Add events to external calendars
- **Social Media:** Share event updates automatically',
    'Learn how to use the comprehensive event management dashboard to oversee your events.',
    'events',
    ARRAY['dashboard', 'management', 'analytics'],
    5
),
(
    'User Authentication & Profiles',
    'user-authentication-profiles',
    '# User Authentication & Profiles

Secure account management and personalized profiles on NexusEvents.

## Creating Your Account

### Sign Up Process
1. **Email Registration:** Use your email address to create an account
2. **Password Setup:** Create a strong, secure password
3. **Email Verification:** Confirm your email address
4. **Profile Completion:** Add your basic information

### Account Security
- **Strong Passwords:** Use a mix of letters, numbers, and symbols
- **Two-Factor Authentication:** Add extra security to your account
- **Password Recovery:** Reset your password if forgotten
- **Account Lockout:** Automatic protection against suspicious activity

## Profile Management

### Basic Information
- **Full Name:** Your display name on the platform
- **Profile Picture:** Upload a photo for your avatar
- **Bio:** Share a brief description about yourself
- **Location:** Add your city or region

### Social Links
- **Website:** Link to your personal or professional website
- **LinkedIn:** Connect your professional profile
- **Twitter/X:** Share your social media presence
- **Instagram:** Add your Instagram handle

### Privacy Settings
- **Profile Visibility:** Control who can see your profile
- **Contact Information:** Manage who can contact you
- **Event History:** Choose what event activity to share
- **Data Sharing:** Control how your data is used

## Account Features

### Personal Dashboard
- **My Events:** View events you''ve created
- **Registered Events:** See events you''re attending
- **Saved Events:** Access your bookmarked events
- **Activity Feed:** Track your recent activity

### Notification Preferences
- **Email Notifications:** Choose what emails you receive
- **Push Notifications:** Control in-app notifications
- **Event Reminders:** Set up automatic event reminders
- **Marketing Communications:** Opt in/out of promotional emails

### Data Management
- **Download Data:** Export your personal information
- **Delete Account:** Permanently remove your account
- **Data Retention:** Understand how long data is kept
- **Privacy Policy:** Review our data protection practices

## Security Best Practices

### Password Security
- Use unique passwords for each account
- Enable two-factor authentication
- Regularly update your password
- Never share your login credentials

### Account Monitoring
- Review your login activity regularly
- Report suspicious activity immediately
- Keep your contact information updated
- Monitor your event registrations

### Privacy Protection
- Be careful with personal information
- Review privacy settings regularly
- Understand data sharing policies
- Contact support for privacy concerns',
    'Learn about account security, profile management, and privacy settings.',
    'account',
    ARRAY['authentication', 'profiles', 'security'],
    6
),
(
    'Interest-Based Matching',
    'interest-based-matching',
    '# Interest-Based Matching

Discover events that match your interests and connect with like-minded people.

## Setting Up Your Interests

### Interest Categories
Choose from a wide range of interest categories:
- **Technology:** Programming, AI, Web Development
- **Arts & Culture:** Music, Art, Theater, Literature
- **Sports & Fitness:** Running, Yoga, Team Sports
- **Business:** Networking, Entrepreneurship, Marketing
- **Education:** Workshops, Courses, Conferences
- **Social:** Meetups, Parties, Community Events

### Adding Interests
1. **Browse Categories:** Explore different interest areas
2. **Select Interests:** Choose topics that interest you
3. **Set Priority:** Mark your most important interests
4. **Update Regularly:** Keep your interests current

## How Matching Works

### Event Recommendations
- **Personalized Feed:** See events based on your interests
- **Relevance Scoring:** Events ranked by interest match
- **New Discoveries:** Find events outside your usual categories
- **Trending Events:** Popular events in your interest areas

### Smart Suggestions
- **Similar Events:** Based on your past attendance
- **Popular in Category:** Trending events in your interests
- **Friend Recommendations:** Events your connections are attending
- **Location-Based:** Events near you in your interest areas

## Managing Your Interests

### Interest Profile
- **Primary Interests:** Your main focus areas
- **Secondary Interests:** Additional topics you enjoy
- **Interest Level:** How passionate you are about each topic
- **Availability:** When you''re typically free for events

### Privacy Controls
- **Public Profile:** Show interests on your profile
- **Private Interests:** Keep some interests private
- **Event Visibility:** Control who sees your event activity
- **Recommendation Settings:** Adjust suggestion preferences

## Finding Events

### Discovery Methods
- **Interest Feed:** Personalized event recommendations
- **Category Browse:** Explore events by category
- **Search Function:** Find specific types of events
- **Location Search:** Discover events near you

### Event Filtering
- **Date Range:** Filter by when events happen
- **Location:** Find events in specific areas
- **Price:** Filter by free or paid events
- **Event Type:** In-person, virtual, or hybrid events

## Building Connections

### Like-Minded People
- **Interest Groups:** Connect with people who share your interests
- **Event Networking:** Meet people at events you attend
- **Community Building:** Join interest-based communities
- **Friend Suggestions:** Connect with people with similar interests

### Social Features
- **Event Sharing:** Share interesting events with friends
- **Group Attendance:** Coordinate attending events together
- **Recommendations:** Suggest events to your network
- **Activity Feed:** See what your connections are doing

## Tips for Better Matching

### Keep Interests Updated
- Regularly review and update your interests
- Add new interests as you discover them
- Remove interests you''re no longer interested in
- Adjust interest levels based on current priorities

### Engage with Recommendations
- Attend recommended events to improve suggestions
- Rate events after attending
- Provide feedback on event quality
- Share events you enjoy with others

### Explore New Categories
- Try events outside your comfort zone
- Discover new interests through events
- Attend diverse events to broaden your network
- Be open to unexpected recommendations',
    'Discover events that match your interests and connect with like-minded people.',
    'discovery',
    ARRAY['interests', 'matching', 'recommendations'],
    7
),
(
    'Calendar Integration',
    'calendar-integration',
    '# Calendar Integration

Seamlessly sync your NexusEvents with your favorite calendar applications.

## Supported Calendars

### Google Calendar
- **Automatic Sync:** Events automatically added to your Google Calendar
- **Real-time Updates:** Changes sync immediately
- **Multiple Calendars:** Choose which calendar to use
- **Reminder Settings:** Customize notification preferences

### Apple Calendar
- **iCloud Integration:** Sync with your Apple devices
- **Siri Integration:** Ask Siri about your events
- **Apple Watch:** Get notifications on your watch
- **Family Sharing:** Share events with family members

### Microsoft Outlook
- **Office 365 Integration:** Works with your work calendar
- **Exchange Support:** Compatible with Exchange servers
- **Outlook Web:** Access from any browser
- **Mobile Apps:** Sync with Outlook mobile apps

### Other Calendars
- **Yahoo Calendar:** Full compatibility
- **Thunderbird:** Works with Lightning extension
- **Any iCal-Compatible:** Export to any calendar that supports iCal

## Setting Up Integration

### Initial Setup
1. **Go to Settings:** Access your account settings
2. **Calendar Section:** Find the calendar integration area
3. **Choose Calendar:** Select your preferred calendar
4. **Authorize Access:** Grant permission to sync events
5. **Test Sync:** Verify events appear in your calendar

### Configuration Options
- **Auto-Sync:** Automatically add all events
- **Manual Sync:** Choose which events to add
- **Reminder Timing:** Set when to receive notifications
- **Calendar Selection:** Choose specific calendars

## Event Types and Sync

### Events You Create
- **Automatic Addition:** Your created events sync automatically
- **Updates Sync:** Changes reflect in your calendar
- **Cancellation Sync:** Cancelled events are removed
- **Rescheduling:** Updated times sync immediately

### Events You Attend
- **Registration Sync:** Events added when you register
- **Ticket Information:** QR codes and details included
- **Location Details:** Addresses and virtual links included
- **Host Information:** Contact details for event hosts

### Event Updates
- **Time Changes:** Updated times sync automatically
- **Location Changes:** New locations update in calendar
- **Cancellations:** Removed from calendar automatically
- **Additional Details:** New information syncs immediately

## Managing Your Calendar

### Sync Settings
- **Sync Frequency:** How often to check for updates
- **Event Types:** Choose which events to sync
- **Privacy Controls:** Control what information is shared
- **Data Retention:** How long to keep synced data

### Troubleshooting
- **Sync Issues:** Common problems and solutions
- **Permission Errors:** Fixing authorization problems
- **Duplicate Events:** Preventing multiple entries
- **Missing Events:** Ensuring all events sync properly

### Advanced Features
- **Multiple Calendars:** Sync to different calendars
- **Custom Reminders:** Set specific notification times
- **Event Templates:** Use templates for recurring events
- **Batch Operations:** Sync multiple events at once

## Privacy and Security

### Data Protection
- **Secure Sync:** All data transmitted securely
- **Limited Access:** Only necessary data is shared
- **User Control:** You control what gets synced
- **Data Deletion:** Remove synced data when needed

### Privacy Settings
- **Event Visibility:** Control what appears in calendar
- **Details Sharing:** Choose what information to include
- **Third-party Access:** Manage calendar app permissions
- **Data Retention:** Control how long data is kept

## Best Practices

### Regular Maintenance
- **Review Sync Settings:** Check settings periodically
- **Update Permissions:** Keep calendar access current
- **Clean Up Events:** Remove old or cancelled events
- **Test Integration:** Verify sync is working properly

### Optimization Tips
- **Use Auto-Sync:** For convenience and reliability
- **Set Appropriate Reminders:** Don''t miss important events
- **Organize Calendars:** Use separate calendars for different purposes
- **Backup Important Events:** Keep local copies of critical events',
    'Seamlessly sync your NexusEvents with your favorite calendar applications.',
    'integrations',
    ARRAY['calendar', 'sync', 'google', 'apple', 'outlook'],
    8
),
(
    'Notification System',
    'notification-system',
    '# Notification System

Stay informed about your events with our comprehensive notification system.

## Notification Types

### Event Notifications
- **Registration Confirmations:** When someone registers for your event
- **Event Updates:** Changes to event details or timing
- **Reminders:** Pre-event notifications for attendees
- **Cancellations:** When events are cancelled or postponed

### System Notifications
- **Account Updates:** Changes to your account or profile
- **Security Alerts:** Login attempts or security issues
- **Feature Updates:** New platform features and improvements
- **Maintenance Notices:** Scheduled maintenance or downtime

### Social Notifications
- **Friend Activity:** When friends register for events
- **Event Recommendations:** Suggested events based on your interests
- **Community Updates:** News from your interest groups
- **Achievement Badges:** Milestones and accomplishments

## Managing Notifications

### Email Notifications
- **Frequency:** Choose how often to receive emails
- **Types:** Select which notifications to receive
- **Format:** HTML or plain text emails
- **Unsubscribe:** Easy opt-out from specific notification types

### Push Notifications
- **Mobile Alerts:** Instant notifications on your phone
- **Desktop Notifications:** Browser-based notifications
- **Sound Alerts:** Audio notifications for important updates
- **Vibration:** Haptic feedback for mobile devices

### In-App Notifications
- **Notification Center:** View all notifications in one place
- **Real-time Updates:** Instant notification delivery
- **Action Buttons:** Quick actions from notifications
- **Mark as Read:** Manage notification status

## Customizing Your Experience

### Notification Preferences
- **Event Hosting:** Notifications for events you create
- **Event Attendance:** Notifications for events you attend
- **Social Activity:** Notifications about friends and connections
- **System Updates:** Platform and feature notifications

### Timing Controls
- **Immediate:** Receive notifications instantly
- **Daily Digest:** Summary of notifications once per day
- **Weekly Summary:** Weekly overview of activity
- **Custom Schedule:** Set your own notification timing

### Quiet Hours
- **Do Not Disturb:** Set times when notifications are silenced
- **Time Zone Support:** Automatic time zone detection
- **Emergency Override:** Important notifications still come through
- **Custom Rules:** Create specific quiet hour schedules

## Advanced Features

### Smart Notifications
- **Relevance Filtering:** Only show relevant notifications
- **Priority Sorting:** Important notifications appear first
- **Context Awareness:** Notifications based on your activity
- **Learning Preferences:** System learns your notification habits

### Notification Actions
- **Quick Reply:** Respond to messages directly
- **Event Registration:** Register for events from notifications
- **Calendar Add:** Add events to calendar from notifications
- **Share:** Share notifications with friends

### Integration Options
- **Email Integration:** Forward notifications to email
- **SMS Notifications:** Receive text message alerts
- **Slack Integration:** Send notifications to Slack channels
- **Webhook Support:** Custom notification endpoints

## Troubleshooting

### Common Issues
- **Missing Notifications:** Check settings and permissions
- **Too Many Notifications:** Adjust frequency and types
- **Delivery Delays:** Check internet connection and settings
- **Spam Filters:** Ensure notifications aren''t blocked

### Settings Management
- **Reset Preferences:** Restore default notification settings
- **Bulk Actions:** Update multiple notification types at once
- **Import/Export:** Backup and restore notification preferences
- **Account Sync:** Sync settings across devices

## Best Practices

### Optimal Setup
- **Start Conservative:** Begin with fewer notifications
- **Gradually Increase:** Add more as you get comfortable
- **Regular Review:** Periodically review notification settings
- **Test Different Types:** Try various notification formats

### Productivity Tips
- **Use Quiet Hours:** Avoid distractions during work time
- **Set Priorities:** Focus on important notifications
- **Batch Processing:** Handle notifications in batches
- **Unsubscribe Regularly:** Remove unnecessary notifications

### Privacy Considerations
- **Review Permissions:** Check what data notifications access
- **Limit Sharing:** Control what information is shared
- **Secure Access:** Use strong passwords and 2FA
- **Regular Audits:** Review notification history periodically',
    'Stay informed about your events with our comprehensive notification system.',
    'notifications',
    ARRAY['notifications', 'alerts', 'communication'],
    9
),
(
    'Admin Features & Moderation',
    'admin-features-moderation',
    '# Admin Features & Moderation

Comprehensive tools for platform administrators to manage events and users.

## Admin Dashboard

### Overview Statistics
- **Total Users:** Platform user count and growth
- **Active Events:** Currently running events
- **System Health:** Platform performance metrics
- **Recent Activity:** Latest admin actions and events

### Quick Actions
- **User Management:** View and manage user accounts
- **Event Moderation:** Review and approve events
- **System Reports:** Generate platform analytics
- **Support Tickets:** Handle user support requests

## User Management

### User Overview
- **Account Status:** Active, suspended, or banned users
- **Registration Date:** When users joined the platform
- **Activity Level:** How active users are on the platform
- **Event History:** Events created and attended

### User Actions
- **View Profile:** Access complete user information
- **Suspend Account:** Temporarily disable user accounts
- **Ban User:** Permanently remove users from platform
- **Reset Password:** Help users regain account access
- **Edit Profile:** Update user information if needed

### Bulk Operations
- **Select Multiple Users:** Choose several users at once
- **Bulk Actions:** Apply actions to multiple users
- **Export User Data:** Download user information
- **Mass Communications:** Send messages to user groups

## Event Moderation

### Event Review Process
- **Pending Review:** Events awaiting approval
- **Content Guidelines:** Check against platform policies
- **Spam Detection:** Identify and remove spam events
- **Quality Control:** Ensure event quality standards

### Moderation Actions
- **Approve Event:** Allow event to go live
- **Reject Event:** Deny event publication
- **Request Changes:** Ask for modifications
- **Flag for Review:** Mark for further investigation

### Event Management
- **Pause Events:** Temporarily stop event registrations
- **Cancel Events:** Remove events from platform
- **Edit Events:** Modify event details if needed
- **Contact Hosts:** Communicate with event creators

## Content Moderation

### Automated Systems
- **Spam Detection:** AI-powered spam identification
- **Inappropriate Content:** Automatic content filtering
- **Duplicate Detection:** Find and merge duplicate events
- **Quality Scoring:** Rate event quality automatically

### Manual Review
- **Reported Content:** Review user-reported issues
- **Appeal Process:** Handle user appeals
- **Policy Enforcement:** Apply platform guidelines
- **Escalation Procedures:** Handle complex cases

### Moderation Tools
- **Content Filters:** Set up automatic filtering rules
- **Keyword Blocking:** Block inappropriate keywords
- **Image Moderation:** Review and approve images
- **Link Scanning:** Check external links for safety

## System Administration

### Platform Settings
- **Feature Toggles:** Enable/disable platform features
- **System Configuration:** Adjust platform parameters
- **Performance Monitoring:** Track system performance
- **Backup Management:** Manage data backups

### Security Management
- **Access Control:** Manage admin permissions
- **Security Monitoring:** Track security events
- **Incident Response:** Handle security incidents
- **Audit Logs:** Review admin actions

### Analytics and Reporting
- **User Analytics:** Track user behavior and trends
- **Event Analytics:** Monitor event performance
- **System Metrics:** Platform usage statistics
- **Custom Reports:** Generate specific reports

## Communication Tools

### User Communications
- **Announcements:** Send platform-wide messages
- **Targeted Messages:** Contact specific user groups
- **Support Responses:** Reply to user support requests
- **Policy Updates:** Communicate policy changes

### Host Communications
- **Event Guidelines:** Share best practices
- **Policy Reminders:** Remind hosts of platform rules
- **Feature Updates:** Announce new features
- **Community Building:** Foster host community

## Support and Help

### User Support
- **Ticket Management:** Handle support requests
- **FAQ Management:** Update help documentation
- **Live Chat:** Provide real-time support
- **Escalation Procedures:** Handle complex issues

### Documentation
- **Admin Guides:** Documentation for administrators
- **Policy Documents:** Platform rules and guidelines
- **Training Materials:** Help new admins get started
- **Best Practices:** Recommended procedures

## Best Practices

### Effective Moderation
- **Consistent Application:** Apply policies consistently
- **Transparent Communication:** Clear communication with users
- **Fair Process:** Provide fair appeal procedures
- **Documentation:** Keep records of all actions

### Community Building
- **Positive Reinforcement:** Reward good behavior
- **Educational Approach:** Help users understand policies
- **Community Guidelines:** Clear community standards
- **User Feedback:** Listen to user concerns

### System Management
- **Regular Monitoring:** Check system health regularly
- **Proactive Maintenance:** Address issues before they become problems
- **Performance Optimization:** Keep system running smoothly
- **Security Updates:** Stay current with security patches',
    'Comprehensive tools for platform administrators to manage events and users.',
    'admin',
    ARRAY['admin', 'moderation', 'management'],
    10
),
(
    'Privacy & Security',
    'privacy-security',
    '# Privacy & Security

Your data protection and account security are our top priorities.

## Data Protection

### Information We Collect
- **Account Information:** Name, email, profile details
- **Event Data:** Events you create and attend
- **Usage Analytics:** How you use the platform
- **Technical Data:** Device information and logs

### How We Use Your Data
- **Service Provision:** Provide event management services
- **Personalization:** Customize your experience
- **Communication:** Send important updates and notifications
- **Improvement:** Enhance platform features and performance

### Data Sharing
- **Third-party Services:** Limited sharing with essential services
- **Legal Requirements:** When required by law
- **User Consent:** Only with your explicit permission
- **Aggregated Data:** Anonymous statistics for analysis

## Account Security

### Password Security
- **Strong Passwords:** Minimum requirements and best practices
- **Password Updates:** Regular password changes
- **Password Recovery:** Secure account recovery process
- **Password Managers:** Using password managers safely

### Two-Factor Authentication
- **Setup Process:** How to enable 2FA
- **Authentication Methods:** SMS, email, or authenticator apps
- **Recovery Codes:** Backup access methods
- **Device Management:** Managing trusted devices

### Login Security
- **Login Monitoring:** Track account access
- **Suspicious Activity:** Identifying and reporting issues
- **Account Lockout:** Automatic security measures
- **Session Management:** Managing active sessions

## Privacy Controls

### Profile Privacy
- **Public Information:** What others can see
- **Private Information:** What stays private
- **Profile Visibility:** Control who sees your profile
- **Contact Information:** Managing contact preferences

### Event Privacy
- **Public Events:** Visible to everyone
- **Private Events:** Invitation only
- **Hidden Location:** Location privacy options
- **Attendee Lists:** Control attendee visibility

### Data Control
- **Data Access:** View your stored information
- **Data Export:** Download your data
- **Data Deletion:** Remove your information
- **Account Deletion:** Permanently delete your account

## Platform Security

### Infrastructure Security
- **Data Encryption:** All data encrypted in transit and at rest
- **Secure Hosting:** Enterprise-grade hosting infrastructure
- **Regular Audits:** Security assessments and penetration testing
- **Incident Response:** Rapid response to security issues

### Application Security
- **Secure Development:** Security-first development practices
- **Vulnerability Management:** Regular security updates
- **Input Validation:** Protection against malicious input
- **Access Controls:** Strict access management

### Compliance
- **GDPR Compliance:** European data protection regulations
- **CCPA Compliance:** California privacy laws
- **Industry Standards:** Following security best practices
- **Regular Reviews:** Ongoing compliance monitoring

## User Responsibilities

### Account Protection
- **Secure Passwords:** Use strong, unique passwords
- **Device Security:** Keep devices updated and secure
- **Login Monitoring:** Watch for suspicious activity
- **Immediate Reporting:** Report security concerns

### Data Management
- **Information Accuracy:** Keep profile information current
- **Appropriate Sharing:** Be careful with personal information
- **Regular Reviews:** Periodically review privacy settings
- **Clean Up:** Remove unnecessary information

### Community Guidelines
- **Respectful Behavior:** Treat others with respect
- **Appropriate Content:** Follow content guidelines
- **Reporting Issues:** Report inappropriate content
- **Privacy Respect:** Respect others'' privacy

## Incident Response

### Security Incidents
- **Detection:** How we identify security issues
- **Response Time:** Rapid response procedures
- **User Notification:** How we inform users of issues
- **Resolution:** Steps to resolve security problems

### Data Breaches
- **Breach Notification:** How we notify users
- **Impact Assessment:** Understanding the scope
- **Remediation Steps:** Actions to address issues
- **Prevention Measures:** Steps to prevent future issues

### Support Process
- **Reporting Security Issues:** How to report problems
- **Support Channels:** Available support options
- **Response Timeline:** Expected response times
- **Escalation Procedures:** When to escalate issues

## Best Practices

### Personal Security
- **Regular Updates:** Keep software and apps updated
- **Phishing Awareness:** Recognize and avoid phishing attempts
- **Secure Networks:** Use secure internet connections
- **Backup Data:** Regular data backups

### Privacy Habits
- **Minimal Sharing:** Only share necessary information
- **Regular Reviews:** Check privacy settings regularly
- **Opt-out Options:** Use available privacy controls
- **Stay Informed:** Keep up with privacy updates

### Community Safety
- **Report Concerns:** Report suspicious activity
- **Help Others:** Assist with community safety
- **Follow Guidelines:** Adhere to platform rules
- **Stay Vigilant:** Be aware of potential issues',
    'Your data protection and account security are our top priorities.',
    'security',
    ARRAY['privacy', 'security', 'data-protection'],
    11
),
(
    'Mobile App Features',
    'mobile-app-features',
    '# Mobile App Features

Access NexusEvents on the go with our comprehensive mobile application.

## App Overview

### Available Platforms
- **iOS App:** Available on the App Store
- **Android App:** Available on Google Play Store
- **Progressive Web App:** Access via mobile browser
- **Cross-Platform Sync:** Seamless data synchronization

### Core Features
- **Event Discovery:** Browse and search for events
- **Event Creation:** Create events directly from your phone
- **QR Code Scanning:** Check in attendees at events
- **Real-time Updates:** Instant notifications and updates

## Event Management

### Creating Events
- **Quick Creation:** Streamlined event creation process
- **Photo Upload:** Add event images from your camera
- **Location Services:** Use GPS for accurate location data
- **Draft Saving:** Save events as drafts to finish later

### Managing Events
- **Attendee List:** View and manage event attendees
- **Check-in System:** Scan QR codes to check in guests
- **Real-time Updates:** See registrations as they happen
- **Quick Actions:** Pause, edit, or cancel events

### Event Analytics
- **Registration Tracking:** Monitor registration progress
- **Attendance Metrics:** Track check-in rates
- **Revenue Tracking:** Monitor ticket sales (if applicable)
- **Performance Insights:** Event success metrics

## QR Code Features

### QR Code Generation
- **Automatic Generation:** QR codes created for each attendee
- **Custom Design:** Branded QR codes for your events
- **Offline Access:** QR codes work without internet
- **Security Features:** Encrypted and secure codes

### QR Code Scanning
- **Fast Scanning:** Quick and accurate QR code reading
- **Batch Processing:** Check in multiple attendees quickly
- **Error Handling:** Graceful handling of invalid codes
- **Audit Trail:** Complete record of check-ins

### Advanced Features
- **Custom Fields:** Include custom data in QR codes
- **Time-based Validation:** QR codes with expiration times
- **Duplicate Prevention:** Prevent multiple check-ins
- **Export Data:** Download check-in reports

## User Experience

### Interface Design
- **Intuitive Navigation:** Easy-to-use interface
- **Dark Mode:** Eye-friendly dark theme option
- **Responsive Design:** Optimized for all screen sizes
- **Accessibility:** Support for accessibility features

### Performance
- **Fast Loading:** Quick app startup and navigation
- **Offline Support:** Basic functionality without internet
- **Battery Optimization:** Efficient battery usage
- **Data Usage:** Minimal data consumption

### Personalization
- **Custom Themes:** Personalize app appearance
- **Notification Preferences:** Customize notification settings
- **Language Support:** Multiple language options
- **Regional Settings:** Local date and time formats

## Social Features

### Community Building
- **Friend Connections:** Connect with other users
- **Event Sharing:** Share events with friends
- **Group Events:** Coordinate group attendance
- **Social Feed:** See friends'' event activity

### Networking
- **Business Cards:** Digital business card exchange
- **Contact Management:** Manage event contacts
- **Follow Users:** Follow interesting event creators
- **Recommendations:** Get event suggestions from friends

### Communication
- **In-App Messaging:** Chat with event attendees
- **Group Chats:** Communicate with event groups
- **Announcements:** Send event updates
- **Push Notifications:** Real-time message delivery

## Advanced Features

### Location Services
- **GPS Integration:** Accurate location tracking
- **Nearby Events:** Find events close to you
- **Directions:** Get directions to event venues
- **Location Privacy:** Control location sharing

### Calendar Integration
- **Automatic Sync:** Events added to phone calendar
- **Reminder Settings:** Customizable event reminders
- **Calendar Apps:** Works with all major calendar apps
- **Time Zone Support:** Automatic time zone handling

### Payment Integration
- **Secure Payments:** Safe payment processing
- **Multiple Methods:** Credit cards, digital wallets
- **Receipt Management:** Digital receipt storage
- **Refund Processing:** Easy refund requests

## Offline Capabilities

### Offline Access
- **Event Information:** View saved event details
- **QR Code Scanning:** Check in without internet
- **Basic Navigation:** Navigate saved events
- **Data Sync:** Automatic sync when online

### Data Management
- **Local Storage:** Store data on device
- **Sync Management:** Control data synchronization
- **Storage Optimization:** Efficient data storage
- **Cache Management:** Smart caching system

## Troubleshooting

### Common Issues
- **App Crashes:** Fixing app stability issues
- **Sync Problems:** Resolving data sync issues
- **Performance Issues:** Improving app performance
- **Login Problems:** Resolving authentication issues

### Support Options
- **In-App Help:** Built-in help and tutorials
- **Support Chat:** Live chat with support team
- **Email Support:** Contact support via email
- **Community Forums:** User community support

## Best Practices

### App Usage
- **Regular Updates:** Keep app updated
- **Battery Management:** Optimize battery usage
- **Data Usage:** Monitor data consumption
- **Security:** Use app security features

### Event Management
- **Pre-event Testing:** Test features before events
- **Backup Plans:** Have offline alternatives
- **Staff Training:** Train event staff on app usage
- **User Support:** Help attendees with app issues

### Data Management
- **Regular Backups:** Backup important data
- **Storage Management:** Manage device storage
- **Privacy Settings:** Review privacy controls
- **Account Security:** Use security features',
    'Access NexusEvents on the go with our comprehensive mobile application.',
    'mobile',
    ARRAY['mobile', 'app', 'qr-codes', 'offline'],
    12
);

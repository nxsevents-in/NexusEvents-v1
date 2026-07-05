-- User Management & Profiles Help Articles
-- This migration adds comprehensive help articles for user profiles and management

INSERT INTO public.help_articles (title, slug, content, excerpt, category, tags, order_index) VALUES
(
    'User Profiles & Settings',
    'user-profiles-settings',
    '# User Profiles & Settings

Your profile is your digital identity on NexusEvents. It helps others learn about you and enables personalized features.

## Profile Overview

### Profile Components
- **Basic Information**: Name, bio, location
- **Profile Picture**: Your avatar image
- **Social Links**: Instagram, LinkedIn, Twitter, etc.
- **Interests**: Your event preferences
- **Privacy Settings**: Control what others see

### Profile Visibility
- **Public Profile**: Visible to all users
- **Event Attendees**: Only visible to event participants
- **Private**: Only visible to you
- **Custom**: Selective visibility settings

## Creating Your Profile

### Basic Information
1. **Full Name**: Your complete name
2. **Username**: Unique identifier (optional)
3. **Bio**: Brief description about yourself
4. **Location**: Your city or region
5. **Website**: Your personal or business website

### Profile Picture
- **Image Requirements**: JPG, PNG, WebP formats
- **Size Limit**: Maximum 5MB
- **Aspect Ratio**: Square recommended (1:1)
- **Quality**: High-resolution images preferred

### Social Media Links
- **Instagram**: Your Instagram handle
- **LinkedIn**: Your LinkedIn profile
- **Twitter**: Your Twitter handle
- **YouTube**: Your YouTube channel
- **Custom Links**: Any other relevant links

## Profile Customization

### Profile Themes
- **Color Schemes**: Choose your preferred colors
- **Layout Options**: Different profile layouts
- **Custom Styling**: Personalize your appearance
- **Branding**: Add your personal brand elements

### Profile Sections
- **About Me**: Detailed personal information
- **Event History**: Your past event participation
- **Interests**: Your hobbies and preferences
- **Skills**: Your professional skills
- **Certifications**: Your qualifications

### Privacy Controls
- **Profile Visibility**: Control who sees your profile
- **Contact Information**: Manage contact details visibility
- **Event History**: Control event participation visibility
- **Social Links**: Manage social media visibility

## User Interests System

### Interest Categories
- **Arts and Culture**: Art, music, theater, museums
- **Business**: Networking, entrepreneurship, professional development
- **Education**: Learning, workshops, courses
- **Entertainment**: Movies, games, shows
- **Family and Kids**: Family-friendly activities
- **Food and Drink**: Restaurants, cooking, wine tasting
- **Hobbies**: Sports, crafts, outdoor activities
- **Lifestyle**: Fashion, wellness, personal development
- **Social**: Meetups, parties, community events
- **Sports**: Fitness, athletics, competitions
- **Technology**: Tech events, coding, innovation
- **Travel**: Tourism, adventure, exploration

### Adding Interests
1. **Browse Categories**: Explore available interest categories
2. **Select Interests**: Choose relevant interests
3. **Custom Interests**: Add your own custom interests
4. **Priority Setting**: Set interest priorities
5. **Save Preferences**: Save your interest selections

### Interest Management
- **Edit Interests**: Modify your interest selections
- **Remove Interests**: Remove unwanted interests
- **Reorder Interests**: Arrange interests by priority
- **Interest History**: View your interest evolution

## Privacy & Security

### Privacy Settings
- **Profile Visibility**: Control profile visibility
- **Contact Information**: Manage contact details
- **Event Participation**: Control event history visibility
- **Search Visibility**: Control search result visibility

### Data Protection
- **Personal Information**: Secure storage of personal data
- **Contact Details**: Protected contact information
- **Event History**: Secure event participation records
- **Payment Information**: Encrypted payment data

### Account Security
- **Password Management**: Strong password requirements
- **Two-Factor Authentication**: Enhanced security (if available)
- **Login History**: Track account access
- **Security Notifications**: Alert for suspicious activity

## Profile Optimization

### Best Practices
- **Complete Profile**: Fill all relevant sections
- **Professional Photo**: Use a clear, professional image
- **Engaging Bio**: Write an interesting bio
- **Relevant Interests**: Add meaningful interests
- **Regular Updates**: Keep profile current

### Profile Tips
- **Be Authentic**: Show your true personality
- **Use Keywords**: Include relevant keywords
- **Add Links**: Include relevant social media
- **Update Regularly**: Keep information current
- **Engage**: Participate in community features

### Profile Analytics
- **Profile Views**: Track profile visibility
- **Event Matches**: See interest-based matches
- **Engagement Metrics**: Track profile engagement
- **Improvement Suggestions**: Get optimization tips

## Account Management

### Account Settings
- **Email Preferences**: Manage email notifications
- **Notification Settings**: Control notification types
- **Language Preferences**: Set preferred language
- **Time Zone**: Configure your time zone

### Account Actions
- **Edit Profile**: Modify profile information
- **Change Password**: Update account password
- **Delete Account**: Permanently delete account
- **Export Data**: Download your data

### Account Recovery
- **Password Reset**: Recover forgotten password
- **Email Verification**: Verify email address
- **Account Lockout**: Handle account lockouts
- **Support Contact**: Get account help

## Troubleshooting

### Common Issues
- **Profile Not Saving**: Check required fields
- **Image Not Uploading**: Verify file format and size
- **Interests Not Updating**: Refresh page and try again
- **Privacy Settings Not Working**: Clear cache and retry

### Solutions
- **Clear Browser Cache**: Clear browser data
- **Check Internet Connection**: Ensure stable connection
- **Try Different Browser**: Test with alternative browser
- **Contact Support**: Reach out for technical help

### Support Options
- **Help Documentation**: Check help articles
- **Community Forums**: Ask community for help
- **Email Support**: Contact support team
- **Live Chat**: Get real-time assistance

## Advanced Features

### Profile Verification
- **Email Verification**: Verify email address
- **Phone Verification**: Verify phone number
- **Social Media Verification**: Link social accounts
- **Identity Verification**: Enhanced verification (if available)

### Profile Badges
- **Event Host Badge**: For event creators
- **Regular Attendee**: For frequent participants
- **Community Contributor**: For active community members
- **Verified User**: For verified accounts

### Profile Analytics
- **View Statistics**: Track profile views
- **Engagement Metrics**: Monitor engagement
- **Event Participation**: Track event involvement
- **Community Activity**: Monitor community participation',
    'Complete guide to managing your user profile and settings',
    'profiles',
    ARRAY['profiles', 'settings', 'privacy', 'customization'],
    7
),
(
    'User Interests & Discovery',
    'user-interests-discovery',
    '# User Interests & Discovery

The interest system on NexusEvents helps you discover relevant events and connect with like-minded people.

## Understanding Interests

### What Are Interests?
Interests are categories and topics that describe your preferences, hobbies, and activities. They help the platform recommend relevant events and connect you with similar users.

### Interest Categories
- **Arts and Culture**: Art exhibitions, music concerts, theater shows
- **Business**: Networking events, workshops, conferences
- **Education**: Courses, seminars, training sessions
- **Entertainment**: Movies, games, shows, performances
- **Family and Kids**: Family-friendly activities, children''s events
- **Food and Drink**: Cooking classes, wine tastings, food festivals
- **Hobbies**: Sports, crafts, outdoor activities, collections
- **Lifestyle**: Fashion, wellness, personal development
- **Social**: Meetups, parties, community gatherings
- **Sports**: Fitness classes, athletic events, competitions
- **Technology**: Tech meetups, coding workshops, innovation events
- **Travel**: Tourism events, adventure activities, travel meetups

## Setting Up Your Interests

### Getting Started
1. **Access Interests**: Go to your profile settings
2. **Browse Categories**: Explore available interest categories
3. **Select Interests**: Choose relevant interests
4. **Add Custom Interests**: Include specific interests
5. **Set Priorities**: Arrange interests by importance

### Interest Selection Tips
- **Be Specific**: Choose detailed interests over general ones
- **Mix Categories**: Include various types of interests
- **Update Regularly**: Keep interests current
- **Be Honest**: Select genuine interests

### Custom Interests
- **Add Your Own**: Create custom interest tags
- **Specific Topics**: Include niche interests
- **Local Interests**: Add location-specific interests
- **Professional Interests**: Include career-related interests

## Interest-Based Features

### Event Recommendations
- **Personalized Suggestions**: Events matching your interests
- **Relevance Scoring**: How well events match your interests
- **New Discoveries**: Events outside your usual categories
- **Trending in Your Interests**: Popular events in your categories

### User Matching
- **Similar Users**: Find users with similar interests
- **Interest Overlap**: See shared interests with others
- **Community Building**: Connect with like-minded people
- **Networking Opportunities**: Professional and social connections

### Content Discovery
- **Interest-Based Content**: Articles and posts matching interests
- **Community Discussions**: Join interest-based conversations
- **Expert Recommendations**: Get suggestions from experts
- **Trending Topics**: Stay updated on interest trends

## Managing Your Interests

### Interest Dashboard
- **Current Interests**: View all selected interests
- **Interest History**: Track interest changes over time
- **Interest Analytics**: See interest engagement metrics
- **Recommendation Quality**: Rate recommendation accuracy

### Interest Updates
- **Add New Interests**: Discover and add new interests
- **Remove Interests**: Remove outdated or unwanted interests
- **Reorder Interests**: Arrange by priority or preference
- **Interest Groups**: Organize interests into categories

### Interest Privacy
- **Public Interests**: Interests visible to all users
- **Private Interests**: Interests only visible to you
- **Selective Sharing**: Choose which interests to share
- **Interest Visibility**: Control interest display settings

## Discovery Features

### Event Discovery
- **Interest-Based Search**: Find events matching your interests
- **Location-Based Discovery**: Events near your location
- **Time-Based Suggestions**: Events happening soon
- **Popular in Your Network**: Events popular with similar users

### User Discovery
- **Interest Matching**: Find users with similar interests
- **Event Attendees**: Connect with event participants
- **Community Members**: Discover active community members
- **Expert Users**: Find knowledgeable users in your interests

### Content Discovery
- **Interest-Based Articles**: Read content matching your interests
- **Community Posts**: See posts from interest communities
- **Expert Content**: Access expert insights and advice
- **Trending Discussions**: Join popular interest discussions

## Interest Analytics

### Personal Insights
- **Interest Evolution**: Track how interests change over time
- **Event Participation**: See which interests lead to event attendance
- **Social Connections**: Track connections made through interests
- **Engagement Metrics**: Monitor interest-based engagement

### Community Insights
- **Popular Interests**: See trending interests in your area
- **Interest Demographics**: Understand interest demographics
- **Event Trends**: Track interest-based event trends
- **Community Growth**: Monitor community expansion

### Recommendations
- **Improvement Suggestions**: Get tips for better recommendations
- **Interest Expansion**: Suggestions for new interests to explore
- **Event Suggestions**: Recommended events based on interests
- **Connection Opportunities**: Suggested user connections

## Best Practices

### Interest Selection
- **Be Authentic**: Choose genuine interests
- **Stay Current**: Update interests regularly
- **Be Specific**: Select detailed interests
- **Mix Categories**: Include various interest types

### Discovery Engagement
- **Explore Regularly**: Check for new events and users
- **Participate Actively**: Engage with interest-based content
- **Connect Meaningfully**: Build genuine connections
- **Share Knowledge**: Contribute to interest communities

### Privacy Management
- **Control Visibility**: Manage interest privacy settings
- **Selective Sharing**: Choose what to share publicly
- **Regular Review**: Periodically review privacy settings
- **Data Awareness**: Understand how interests are used

## Troubleshooting

### Common Issues
- **Interests Not Saving**: Check internet connection
- **Recommendations Poor**: Update interest selections
- **Discovery Not Working**: Clear cache and refresh
- **Privacy Issues**: Review privacy settings

### Solutions
- **Refresh Page**: Reload the page
- **Clear Cache**: Clear browser cache
- **Update Interests**: Modify interest selections
- **Contact Support**: Get technical assistance

### Support Options
- **Help Documentation**: Check help articles
- **Community Forums**: Ask community for help
- **Email Support**: Contact support team
- **Live Chat**: Get real-time assistance',
    'Complete guide to using interests for event discovery and user connections',
    'interests',
    ARRAY['interests', 'discovery', 'recommendations', 'matching'],
    8
),
(
    'Invite Codes & User Registration',
    'invite-codes-user-registration',
    '# Invite Codes & User Registration

Invite codes are a way to control user registration and build a curated community on NexusEvents.

## Understanding Invite Codes

### What Are Invite Codes?
Invite codes are unique alphanumeric strings that allow new users to register for NexusEvents. They help control platform growth and ensure quality community members.

### Code Types
- **General Codes**: Available to all users
- **Limited Codes**: Restricted number of uses
- **Time-Limited Codes**: Expire after a certain date
- **Special Codes**: For specific groups or events

### Code Features
- **Unique Generation**: Each code is unique
- **Usage Tracking**: Monitor code usage
- **Expiration Control**: Set expiration dates
- **Usage Limits**: Control number of uses

## Getting an Invite Code

### Code Sources
- **Existing Users**: Get codes from current users
- **Event Hosts**: Hosts can generate codes
- **Community Leaders**: Active community members
- **Platform Promotions**: Special promotional codes

### Code Request Process
1. **Find a User**: Connect with existing users
2. **Request Code**: Ask for an invite code
3. **Receive Code**: Get the unique code
4. **Register**: Use code during registration

### Code Sharing
- **Share Responsibly**: Only share with trusted people
- **Track Usage**: Monitor who uses your codes
- **Community Building**: Help build quality community
- **Feedback**: Provide feedback on new users

## Using Invite Codes

### Registration Process
1. **Visit Registration**: Go to registration page
2. **Enter Code**: Input your invite code
3. **Create Account**: Complete registration
4. **Verify Email**: Confirm email address
5. **Complete Profile**: Set up your profile

### Code Validation
- **Format Check**: Verify code format
- **Expiration Check**: Ensure code hasn''t expired
- **Usage Check**: Confirm code hasn''t been used
- **Validity Check**: Verify code is active

### Registration Requirements
- **Valid Email**: Provide working email address
- **Strong Password**: Create secure password
- **Profile Information**: Complete basic profile
- **Terms Acceptance**: Accept platform terms

## Managing Invite Codes

### Code Generation
- **User Generation**: Generate codes as a user
- **Host Generation**: Generate codes as an event host
- **Admin Generation**: Generate codes as an admin
- **Bulk Generation**: Generate multiple codes

### Code Settings
- **Usage Limits**: Set maximum uses per code
- **Expiration Date**: Set code expiration
- **Description**: Add code description
- **Visibility**: Control code visibility

### Code Tracking
- **Usage History**: Track code usage
- **User Analytics**: Monitor new user activity
- **Success Rate**: Track registration success
- **Community Impact**: Measure community growth

## Code Best Practices

### Code Distribution
- **Targeted Sharing**: Share with relevant people
- **Quality Control**: Ensure quality community members
- **Responsible Use**: Use codes responsibly
- **Community Building**: Focus on community growth

### Code Management
- **Regular Review**: Review code usage regularly
- **Update Codes**: Generate new codes as needed
- **Monitor Usage**: Track code effectiveness
- **Adjust Strategy**: Modify code strategy based on results

### User Onboarding
- **Welcome Process**: Welcome new users
- **Profile Setup**: Help with profile creation
- **Feature Introduction**: Introduce platform features
- **Community Integration**: Help integrate into community

## Community Building

### Quality Control
- **Vetted Users**: Ensure quality community members
- **Shared Values**: Connect users with shared values
- **Active Participation**: Encourage active participation
- **Community Guidelines**: Maintain community standards

### Growth Management
- **Controlled Growth**: Manage platform growth
- **Quality Over Quantity**: Focus on quality users
- **Sustainable Growth**: Ensure sustainable community growth
- **Community Health**: Maintain community health

### User Engagement
- **Welcome Messages**: Send welcome messages
- **Feature Introduction**: Introduce platform features
- **Community Events**: Organize community events
- **Support System**: Provide user support

## Troubleshooting

### Common Issues
- **Invalid Code**: Check code format and validity
- **Expired Code**: Request new code
- **Used Code**: Get different code
- **Registration Failed**: Check registration requirements

### Solutions
- **Verify Code**: Double-check code format
- **Request New Code**: Ask for new invite code
- **Check Requirements**: Ensure all requirements met
- **Contact Support**: Get technical assistance

### Support Options
- **Help Documentation**: Check help articles
- **Community Forums**: Ask community for help
- **Email Support**: Contact support team
- **Live Chat**: Get real-time assistance

## Advanced Features

### Code Analytics
- **Usage Statistics**: Track code usage patterns
- **User Demographics**: Analyze new user demographics
- **Conversion Rates**: Measure registration success
- **Community Impact**: Assess community growth

### Code Customization
- **Custom Formats**: Create custom code formats
- **Branded Codes**: Add branding to codes
- **Special Features**: Include special code features
- **Integration**: Integrate with other systems

### Code Security
- **Fraud Prevention**: Prevent code misuse
- **Rate Limiting**: Limit code generation rate
- **Monitoring**: Monitor suspicious activity
- **Reporting**: Report code abuse',
    'Complete guide to invite codes and user registration system',
    'registration',
    ARRAY['invite-codes', 'registration', 'community', 'onboarding'],
    9
);


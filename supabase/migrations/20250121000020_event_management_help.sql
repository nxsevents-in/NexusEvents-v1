-- Event Management Help Articles
-- This migration adds comprehensive help articles for event creation, management, and features

-- Delete existing event-related articles to replace with updated ones
DELETE FROM public.help_articles WHERE category = 'events';

-- Insert comprehensive event management articles
INSERT INTO public.help_articles (title, slug, content, excerpt, category, tags, order_index) VALUES
(
    'Creating Your First Event',
    'creating-your-first-event',
    '# Creating Your First Event

Creating an event on NexusEvents is straightforward and user-friendly. This guide will walk you through the entire process.

## Getting Started

1. **Navigate to Create Event**
   - Click "Create Event" from the header menu
   - Or visit `/create-event` directly
   - You must be logged in to create events

2. **Basic Information**
   - **Event Title**: Choose a clear, descriptive title
   - **Description**: Use the rich text editor to create engaging content
   - **Category**: Select from predefined categories (Arts, Business, Education, etc.)
   - **Date & Time**: Set start and end dates with specific times

## Event Type & Location

### Offline Events
- Enter physical address or venue name
- Use the location picker for precise coordinates
- Add venue details and directions

### Online Events
- Provide meeting link (Zoom, Google Meet, etc.)
- Set up virtual meeting details
- Include technical requirements

### Hybrid Events
- Combine physical and virtual attendance
- Provide both location and online link
- Specify which parts are in-person vs virtual

## Advanced Settings

### Capacity Management
- **Unlimited**: No attendee limit
- **Limited**: Set maximum number of attendees
- **Waitlist**: Automatically manage overflow registrations

### Privacy Settings
- **Public**: Visible to all users
- **Private**: Invitation only
- **Hidden Location**: Location only shared after approval

### Custom Fields
Add custom questions for attendees:
- Text fields for names, preferences
- Email fields for contact information
- Phone fields for mobile numbers
- Number fields for quantities
- Textarea for longer responses
- Select dropdowns for choices

### Contact Details
- Add multiple contact methods
- Include social media links
- Provide emergency contact information

## Payment & Ticketing

### Free Events
- No payment setup required
- Simple registration process

### Paid Events
- **UPI Only**: Accept UPI payments
- **Offline Only**: Cash/check payments
- **Both**: Accept multiple payment methods

### Payment Setup
- Enter UPI ID for digital payments
- Add offline payment instructions
- Set ticket prices
- Configure payment verification requirements

## Event Images

### Image Requirements
- Supported formats: JPG, PNG, WebP
- Maximum size: 5MB
- Recommended aspect ratio: 16:9
- NSFW content is automatically detected and blocked

### Image Optimization
- Images are automatically optimized
- Multiple sizes generated for different devices
- Fast loading on all platforms

## Publishing Your Event

1. **Review Settings**
   - Check all information is correct
   - Verify payment settings
   - Test custom fields

2. **Publish**
   - Click "Create Event" to publish
   - Event becomes immediately visible
   - Share link with potential attendees

3. **Post-Publishing**
   - Event appears in explore page
   - Available for search and discovery
   - Ready for registrations

## Editing Events

### Accessing Edit Mode
- Go to your event management page
- Click "Edit Event" button
- Or visit `/create-event?edit=true&eventId=YOUR_EVENT_ID`

### What Can Be Edited
- All basic information
- Date and time (if no registrations)
- Location and type
- Payment settings
- Custom fields
- Images

### Limitations
- Cannot change event type after registrations
- Some fields may be locked based on status
- Payment method changes require careful consideration

## Event Management Features

### Pause/Resume Registration
- Temporarily stop new registrations
- Useful for capacity management
- Can be resumed anytime

### Host Management
- Add co-hosts to your event
- Assign different permission levels
- Collaborate on event management

### Analytics & Insights
- Track registration progress
- Monitor attendee engagement
- View payment status
- Export attendee lists

## Best Practices

### Event Title
- Keep it clear and descriptive
- Include key details (date, location type)
- Avoid clickbait or misleading titles

### Description
- Use the rich text editor effectively
- Include all important details
- Add images and formatting
- Mention any requirements or restrictions

### Images
- Use high-quality, relevant images
- Ensure good lighting and composition
- Avoid text-heavy images
- Test how it looks on mobile

### Custom Fields
- Only ask for necessary information
- Keep questions clear and concise
- Use appropriate field types
- Consider privacy implications

### Payment Setup
- Test your payment method
- Provide clear instructions
- Include backup payment options
- Set reasonable prices

## Troubleshooting

### Common Issues
- **Image not uploading**: Check file size and format
- **Payment not working**: Verify UPI ID or instructions
- **Custom fields not saving**: Ensure all required fields are filled
- **Location not found**: Try alternative address formats

### Getting Help
- Check this help center for detailed guides
- Contact support for technical issues
- Use the feedback form for suggestions',
    'Complete guide to creating and managing events on NexusEvents',
    'events',
    ARRAY['events', 'creation', 'management', 'getting-started'],
    1
),
(
    'Event Custom Fields',
    'event-custom-fields',
    '# Event Custom Fields

Custom fields allow you to collect specific information from your event attendees beyond the basic registration details.

## Understanding Custom Fields

Custom fields are additional questions or information requests that appear during the registration process. They help you gather relevant information to better organize your event.

## Field Types Available

### Text Field
- **Use case**: Names, preferences, short answers
- **Example**: "What is your dietary preference?"
- **Character limit**: 255 characters

### Email Field
- **Use case**: Additional email addresses
- **Example**: "Work email address"
- **Validation**: Automatic email format checking

### Phone Field
- **Use case**: Contact numbers
- **Example**: "Emergency contact number"
- **Format**: Accepts various phone number formats

### Number Field
- **Use case**: Quantities, ages, counts
- **Example**: "Number of guests"
- **Validation**: Numeric input only

### Textarea Field
- **Use case**: Longer responses, descriptions
- **Example**: "Tell us about your experience level"
- **Character limit**: 1000 characters

### Select Field
- **Use case**: Multiple choice questions
- **Example**: "T-shirt size" with options S, M, L, XL
- **Options**: Add multiple choices

## Creating Custom Fields

### Step 1: Access Custom Fields
1. Go to your event creation/editing page
2. Scroll to the "Custom Fields" section
3. Click "Add Custom Field"

### Step 2: Configure Field
1. **Field Title**: Enter the question or label
2. **Field Type**: Select appropriate type
3. **Required**: Toggle if mandatory
4. **Options**: Add choices for select fields
5. **Display Order**: Arrange field sequence

### Step 3: Save and Test
1. Save the custom field
2. Preview the registration form
3. Test the field functionality

## Best Practices

### Field Design
- **Clear Questions**: Make questions easy to understand
- **Relevant Information**: Only ask for necessary data
- **Logical Order**: Arrange fields in logical sequence
- **Consistent Formatting**: Use consistent naming conventions

### Privacy Considerations
- **Minimal Data**: Collect only essential information
- **Clear Purpose**: Explain why you need the information
- **Data Protection**: Follow privacy guidelines
- **Optional Fields**: Make non-essential fields optional

### User Experience
- **Short Questions**: Keep questions concise
- **Clear Labels**: Use descriptive field titles
- **Helpful Examples**: Provide examples where helpful
- **Mobile Friendly**: Consider mobile input experience

## Common Use Cases

### Conference Events
- **Company/Organization**: Text field
- **Job Title**: Text field
- **Dietary Restrictions**: Select field
- **Special Requirements**: Textarea field

### Workshops
- **Experience Level**: Select field
- **Learning Goals**: Textarea field
- **Equipment Needed**: Text field
- **Previous Workshops**: Text field

### Social Events
- **Plus One**: Number field
- **Food Preferences**: Select field
- **Transportation**: Select field
- **Special Requests**: Textarea field

### Training Sessions
- **Certification Level**: Select field
- **Training Goals**: Textarea field
- **Prerequisites**: Text field
- **Follow-up Contact**: Email field

## Managing Custom Fields

### Editing Fields
- Fields can be edited before any registrations
- After registrations, some changes may be limited
- Test changes thoroughly

### Reordering Fields
- Drag and drop to reorder
- Consider logical flow of information
- Group related fields together

### Deleting Fields
- Only delete if no registrations exist
- Consider impact on existing data
- Backup important information first

## Data Collection

### Viewing Responses
- Access through event management page
- Export data for analysis
- Filter and sort responses

### Data Export
- Download as CSV or Excel
- Include all custom field responses
- Maintain data privacy

## Troubleshooting

### Common Issues
- **Field not saving**: Check required fields
- **Options not appearing**: Verify select field setup
- **Validation errors**: Check field type requirements
- **Display issues**: Test on different devices

### Tips
- Test your form before publishing
- Keep backup of field configurations
- Monitor response quality
- Update fields based on feedback',
    'Learn how to use custom fields to collect specific information from event attendees',
    'events',
    ARRAY['custom-fields', 'registration', 'data-collection'],
    2
),
(
    'Event Location & Types',
    'event-location-types',
    '# Event Location & Types

NexusEvents supports three main event types: offline (in-person), online (virtual), and hybrid events. Each type has specific features and setup requirements.

## Event Types Overview

### Offline Events
Traditional in-person events held at physical locations.

**Best for:**
- Conferences and workshops
- Social gatherings
- Networking events
- Live performances
- Trade shows

### Online Events
Fully virtual events conducted over the internet.

**Best for:**
- Webinars and training
- Virtual conferences
- Online workshops
- Live streaming events
- Remote team meetings

### Hybrid Events
Combination of in-person and virtual attendance.

**Best for:**
- Large conferences
- Corporate events
- Educational programs
- International events
- Events with remote participants

## Setting Up Offline Events

### Location Information
1. **Venue Name**: Enter the venue or location name
2. **Address**: Provide complete address details
3. **City and State**: Include location details
4. **Postal Code**: Add for precise location

### Location Picker
- Use the interactive map to set exact coordinates
- Drag the pin to adjust location
- Verify address accuracy
- Preview location on map

### Additional Details
- **Parking Information**: Include parking details
- **Public Transport**: Add transit information
- **Accessibility**: Note accessibility features
- **Venue Rules**: Include any venue-specific rules

### Best Practices
- Provide detailed directions
- Include landmarks for reference
- Mention parking options
- Add accessibility information
- Include venue contact details

## Setting Up Online Events

### Virtual Platform Setup
1. **Platform Selection**: Choose your virtual platform
   - Zoom
   - Google Meet
   - Microsoft Teams
   - Webex
   - Custom platform

2. **Meeting Link**: Provide the meeting URL
3. **Meeting ID**: Include meeting identifier
4. **Password**: Add if required

### Technical Requirements
- **Internet Speed**: Minimum requirements
- **Device Compatibility**: Supported devices
- **Software Requirements**: Required applications
- **Audio/Video**: Equipment recommendations

### Pre-Event Setup
- **Test Meeting**: Verify platform functionality
- **Backup Plan**: Prepare alternative options
- **Technical Support**: Provide support contact
- **Instructions**: Share joining instructions

### Best Practices
- Test your virtual platform beforehand
- Provide clear joining instructions
- Include technical support information
- Have a backup plan ready
- Send reminders with meeting details

## Setting Up Hybrid Events

### Dual Setup Requirements
1. **Physical Location**: Set up offline event details
2. **Virtual Platform**: Configure online component
3. **Synchronization**: Ensure both components work together

### Content Considerations
- **Live Streaming**: Set up streaming equipment
- **Interactive Elements**: Plan for both audiences
- **Q&A Sessions**: Manage questions from both groups
- **Networking**: Facilitate connections between groups

### Technical Setup
- **Audio/Video Equipment**: Professional setup recommended
- **Internet Connection**: Reliable, high-speed connection
- **Backup Systems**: Redundant systems for reliability
- **Technical Staff**: Support for both formats

### Best Practices
- Test both components thoroughly
- Provide clear instructions for both formats
- Ensure equal experience for all attendees
- Plan for technical difficulties
- Have dedicated support for each format

## Location Privacy Options

### Public Location
- Visible to all users
- Appears in search results
- Full address displayed

### Hidden Location
- Location hidden until approval
- Approximate area shown
- Exact address shared after registration

### Private Location
- Location only shared with approved attendees
- Not visible in public listings
- Requires invitation to access

## Location Management

### Editing Location
- Can be updated before event
- Consider impact on registered attendees
- Send notifications for significant changes

### Location Validation
- Verify address accuracy
- Check for accessibility
- Confirm venue availability
- Test directions and access

### Backup Locations
- Plan for weather-related changes
- Have indoor/outdoor alternatives
- Consider capacity limitations
- Prepare for venue issues

## Accessibility Considerations

### Physical Accessibility
- Wheelchair access
- Elevator availability
- Accessible restrooms
- Parking for disabled attendees

### Virtual Accessibility
- Closed captions
- Screen reader compatibility
- Keyboard navigation
- High contrast options

### Communication
- Clear accessibility information
- Contact for special requirements
- Advance notice for accommodations
- Support during the event

## Troubleshooting

### Common Issues
- **Location not found**: Try alternative address formats
- **Map not loading**: Check internet connection
- **Virtual link issues**: Verify platform settings
- **Accessibility concerns**: Contact venue directly

### Solutions
- Use Google Maps for address verification
- Test virtual platforms before event
- Provide multiple contact methods
- Have backup plans ready

### Support
- Contact support for technical issues
- Check platform documentation
- Use venue support services
- Consult accessibility guidelines',
    'Complete guide to setting up different types of events and locations',
    'events',
    ARRAY['location', 'event-types', 'offline', 'online', 'hybrid'],
    3
);


-- Payment & Ticketing Help Articles
-- This migration adds comprehensive help articles for payment systems and ticketing

INSERT INTO public.help_articles (title, slug, content, excerpt, category, tags, order_index) VALUES
(
    'Payment Methods & Setup',
    'payment-methods-setup',
    '# Payment Methods & Setup

NexusEvents supports multiple payment methods to accommodate different preferences and requirements for your events.

## Payment Method Options

### UPI Payments
India''s most popular digital payment method.

**Features:**
- Instant payments
- No transaction fees
- Works with all UPI apps
- Secure and reliable

**Setup:**
1. Enter your UPI ID (e.g., username@bank)
2. Verify the UPI ID format
3. Test with a small amount
4. Provide payment instructions

### Offline Payments
Traditional payment methods like cash or checks.

**Features:**
- No digital setup required
- Familiar for many users
- No transaction fees
- Immediate confirmation

**Setup:**
1. Add payment instructions
2. Specify payment location
3. Include contact details
4. Set payment deadlines

### Combined Payments
Accept both UPI and offline payments.

**Features:**
- Maximum flexibility
- Cater to all preferences
- Backup payment options
- Higher conversion rates

## Setting Up UPI Payments

### UPI ID Requirements
- **Format**: username@bank (e.g., john@icici)
- **Validation**: Must be a valid UPI ID
- **Verification**: Test before publishing
- **Backup**: Have alternative UPI IDs ready

### Payment Instructions
- **Clear Instructions**: Step-by-step payment guide
- **Screenshot Examples**: Visual payment guides
- **Contact Information**: Support for payment issues
- **Confirmation Process**: How to confirm payment

### Best Practices
- Test your UPI ID with small amounts
- Provide multiple payment options
- Include clear payment instructions
- Set reasonable payment deadlines

## Setting Up Offline Payments

### Payment Instructions
- **Payment Location**: Where to make payments
- **Payment Methods**: Cash, check, bank transfer
- **Contact Person**: Who to contact for payments
- **Payment Deadline**: When payments are due

### Verification Process
- **Payment Confirmation**: How to confirm payment
- **Receipt Requirements**: What receipts to provide
- **Verification Time**: How long verification takes
- **Contact Information**: Who to contact for issues

### Best Practices
- Provide clear payment locations
- Include multiple contact methods
- Set reasonable payment deadlines
- Have backup payment options

## Payment Verification

### Automatic Verification
- **AI-Powered**: Uses AI to verify payment screenshots
- **Fast Processing**: Quick verification turnaround
- **Accuracy**: High accuracy in payment detection
- **Confidence Scores**: Shows verification confidence

### Manual Verification
- **Admin Review**: Manual review by event hosts
- **Detailed Checking**: Thorough payment verification
- **Communication**: Direct contact with attendees
- **Flexibility**: Handle special cases

### Verification Process
1. **Screenshot Upload**: Attendee uploads payment proof
2. **AI Analysis**: Automatic verification attempt
3. **Manual Review**: If AI verification fails
4. **Confirmation**: Payment status updated
5. **Notification**: Attendee notified of status

## Payment Security

### Data Protection
- **Encrypted Storage**: All payment data encrypted
- **Secure Transmission**: HTTPS for all transactions
- **Access Control**: Limited access to payment data
- **Audit Trail**: Complete payment history

### Fraud Prevention
- **Screenshot Validation**: Verify payment authenticity
- **Duplicate Detection**: Prevent duplicate payments
- **Suspicious Activity**: Monitor for unusual patterns
- **Reporting System**: Report suspicious payments

### Privacy Compliance
- **GDPR Compliance**: Follow data protection laws
- **Data Minimization**: Collect only necessary data
- **User Consent**: Clear consent for data collection
- **Data Retention**: Limited data retention periods

## Managing Payments

### Payment Tracking
- **Payment Status**: Track all payment statuses
- **Payment History**: Complete payment records
- **Export Data**: Download payment reports
- **Analytics**: Payment performance insights

### Payment Issues
- **Failed Payments**: Handle payment failures
- **Disputed Payments**: Resolve payment disputes
- **Refund Process**: Handle refund requests
- **Support System**: Payment support channels

### Communication
- **Payment Reminders**: Send payment reminders
- **Status Updates**: Keep attendees informed
- **Support Messages**: Provide payment support
- **Confirmation Emails**: Payment confirmation

## Troubleshooting

### Common Issues
- **UPI ID Not Working**: Verify UPI ID format
- **Payment Not Verified**: Check payment instructions
- **Screenshot Issues**: Ensure clear payment proof
- **Verification Delays**: Contact support for delays

### Solutions
- **Test Payments**: Always test payment setup
- **Clear Instructions**: Provide detailed payment guides
- **Multiple Options**: Offer backup payment methods
- **Support Contact**: Provide payment support contact

### Best Practices
- **Regular Testing**: Test payment systems regularly
- **Clear Communication**: Communicate payment details clearly
- **Backup Plans**: Have alternative payment options
- **Support System**: Provide reliable payment support',
    'Complete guide to setting up and managing payment methods for your events',
    'payments',
    ARRAY['payments', 'upi', 'offline', 'verification'],
    4
),
(
    'QR Code Tickets & Check-ins',
    'qr-code-tickets-checkins',
    '# QR Code Tickets & Check-ins

NexusEvents uses QR codes for seamless ticket management and event check-ins. This system provides security, convenience, and real-time tracking.

## QR Code System Overview

### How QR Codes Work
- **Unique Generation**: Each attendee gets a unique QR code
- **Encrypted Data**: Secure ticket information storage
- **Offline Capable**: Works without internet connection
- **Fast Scanning**: Quick and accurate scanning

### QR Code Features
- **Attendee Information**: Name, email, registration details
- **Event Details**: Event title, date, location
- **Security Features**: Encrypted and tamper-proof
- **Validation**: Real-time ticket validation

## Ticket Generation

### Automatic Generation
- **Registration Trigger**: QR codes created upon registration
- **Unique Identifiers**: Each ticket has unique ID
- **Data Encryption**: Secure ticket data storage
- **Format Standard**: Compatible with all QR scanners

### Ticket Information
- **Attendee Details**: Name, email, registration date
- **Event Information**: Title, date, time, location
- **Custom Fields**: Any additional registration data
- **Security Hash**: Verification and validation data

### Ticket Design
- **Branded Appearance**: Event-specific styling
- **Clear Information**: Easy-to-read ticket details
- **Mobile Optimized**: Optimized for mobile devices
- **Print Friendly**: Suitable for printing

## QR Code Scanning

### Scanner Features
- **Camera Integration**: Use device camera for scanning
- **Auto-Focus**: Automatic focus for clear scanning
- **Multiple Formats**: Support for various QR formats
- **Error Handling**: Graceful handling of invalid codes

### Scanning Process
1. **Open Scanner**: Access QR scanner in event management
2. **Point Camera**: Aim camera at attendee QR code
3. **Auto-Scan**: Automatic code detection and reading
4. **Validation**: Real-time ticket validation
5. **Check-in**: Mark attendee as checked in

### Scanning Modes
- **Single Scan**: Check in one attendee at a time
- **Batch Mode**: Process multiple attendees quickly
- **Manual Entry**: Enter ticket ID manually if needed
- **Offline Mode**: Work without internet connection

## Check-in Management

### Check-in Process
- **Verification**: Validate ticket authenticity
- **Status Update**: Mark attendee as checked in
- **Timestamp**: Record exact check-in time
- **Location**: Track check-in location (if enabled)

### Check-in Features
- **Real-time Updates**: Instant status updates
- **Duplicate Prevention**: Prevent multiple check-ins
- **Audit Trail**: Complete check-in history
- **Notifications**: Notify hosts of check-ins

### Check-in Options
- **Automatic**: Quick automatic check-ins
- **Manual Review**: Manual verification if needed
- **Bulk Check-in**: Check in multiple attendees
- **Offline Sync**: Sync when connection restored

## Ticket Validation

### Validation Process
- **Data Verification**: Check ticket data integrity
- **Event Matching**: Verify event details
- **Attendee Verification**: Confirm attendee identity
- **Status Check**: Verify ticket status

### Validation Features
- **Real-time Validation**: Instant validation results
- **Error Messages**: Clear error explanations
- **Status Updates**: Update ticket status
- **Security Checks**: Prevent ticket fraud

### Common Validation Issues
- **Invalid QR Code**: Corrupted or invalid code
- **Expired Ticket**: Ticket past event date
- **Already Checked In**: Duplicate check-in attempt
- **Wrong Event**: QR code from different event

## Security Features

### Data Protection
- **Encryption**: All ticket data encrypted
- **Secure Transmission**: HTTPS for all communications
- **Access Control**: Limited access to ticket data
- **Audit Logging**: Complete access history

### Fraud Prevention
- **Unique Codes**: Each ticket has unique identifier
- **Tamper Detection**: Detect modified tickets
- **Duplicate Prevention**: Prevent duplicate tickets
- **Expiration**: Automatic ticket expiration

### Privacy Protection
- **Data Minimization**: Collect only necessary data
- **User Consent**: Clear consent for data collection
- **Data Retention**: Limited data retention
- **Access Control**: User controls data access

## Mobile Experience

### Mobile Optimization
- **Responsive Design**: Works on all mobile devices
- **Touch Interface**: Optimized for touch interaction
- **Fast Loading**: Quick loading on mobile networks
- **Offline Support**: Basic functionality offline

### Mobile Features
- **Camera Integration**: Direct camera access
- **Haptic Feedback**: Tactile feedback for actions
- **Push Notifications**: Real-time notifications
- **Mobile Sharing**: Easy ticket sharing

### Mobile Best Practices
- **Test on Devices**: Test on various mobile devices
- **Network Conditions**: Test on different networks
- **Battery Optimization**: Optimize for battery life
- **User Experience**: Focus on mobile UX

## Troubleshooting

### Common Issues
- **QR Code Not Scanning**: Check camera permissions
- **Invalid Ticket**: Verify ticket authenticity
- **Check-in Failed**: Check network connection
- **Scanner Not Working**: Restart scanner app

### Solutions
- **Camera Permissions**: Grant camera access
- **Network Connection**: Ensure stable internet
- **Clear Camera**: Clean camera lens
- **Restart App**: Restart application if needed

### Support
- **Help Documentation**: Check help articles
- **Contact Support**: Reach out for technical help
- **Community Forums**: Ask community for help
- **Video Tutorials**: Watch tutorial videos',
    'Complete guide to QR code tickets and check-in system',
    'tickets',
    ARRAY['qr-codes', 'tickets', 'check-ins', 'validation'],
    5
),
(
    'Payment Verification & AI Validation',
    'payment-verification-ai-validation',
    '# Payment Verification & AI Validation

NexusEvents uses advanced AI technology to automatically verify payment screenshots, making the payment process faster and more reliable.

## AI Payment Verification

### How AI Verification Works
- **Image Analysis**: AI analyzes payment screenshots
- **Pattern Recognition**: Identifies payment patterns
- **Data Extraction**: Extracts payment information
- **Validation Logic**: Validates payment authenticity

### AI Features
- **Fast Processing**: Quick verification turnaround
- **High Accuracy**: Reliable payment detection
- **Multiple Formats**: Support for various payment apps
- **Confidence Scoring**: Shows verification confidence

### Supported Payment Apps
- **UPI Apps**: Google Pay, PhonePe, Paytm, BHIM
- **Bank Apps**: All major bank applications
- **Payment Gateways**: Razorpay, Stripe, etc.
- **Digital Wallets**: Various wallet applications

## Verification Process

### Step 1: Screenshot Upload
- **File Format**: JPG, PNG, WebP formats supported
- **File Size**: Maximum 5MB per screenshot
- **Image Quality**: Clear, readable screenshots required
- **Multiple Uploads**: Support for multiple screenshots

### Step 2: AI Analysis
- **Image Processing**: AI processes the screenshot
- **Data Extraction**: Extracts payment details
- **Pattern Matching**: Matches payment patterns
- **Validation Check**: Validates payment authenticity

### Step 3: Result Generation
- **Confidence Score**: Shows verification confidence (0-100%)
- **Verification Status**: Approved, Rejected, or Manual Review
- **Extracted Data**: Payment amount, date, transaction ID
- **Reasoning**: Explanation for verification result

### Step 4: Status Update
- **Automatic Update**: Payment status updated automatically
- **Notification**: Attendee notified of verification result
- **Manual Review**: If AI confidence is low
- **Support Contact**: Contact information for issues

## Manual Verification

### When Manual Review is Needed
- **Low Confidence**: AI confidence below threshold
- **Unclear Screenshots**: Blurry or unclear images
- **Unusual Formats**: Non-standard payment formats
- **Special Cases**: Complex payment scenarios

### Manual Review Process
- **Host Review**: Event host reviews payment
- **Detailed Analysis**: Thorough payment examination
- **Communication**: Direct contact with attendee
- **Decision Making**: Manual approval or rejection

### Manual Review Features
- **Detailed Interface**: Comprehensive review interface
- **Communication Tools**: Direct messaging with attendees
- **Documentation**: Complete review documentation
- **Audit Trail**: Full review history

## Verification Accuracy

### AI Performance
- **High Accuracy**: 95%+ accuracy rate
- **Fast Processing**: Average 2-3 seconds per verification
- **Continuous Learning**: Improves over time
- **Error Reduction**: Minimizes verification errors

### Confidence Scoring
- **Score Range**: 0-100% confidence
- **High Confidence**: 80%+ automatic approval
- **Medium Confidence**: 50-79% manual review
- **Low Confidence**: Below 50% manual review

### Error Handling
- **False Positives**: Incorrect approvals
- **False Negatives**: Incorrect rejections
- **Edge Cases**: Unusual payment scenarios
- **Improvement Process**: Continuous accuracy improvement

## Best Practices

### Screenshot Quality
- **Clear Images**: High-quality, clear screenshots
- **Complete Information**: Show all payment details
- **Proper Format**: Use supported image formats
- **Reasonable Size**: Keep file size under 5MB

### Payment Information
- **Amount Visible**: Clear payment amount display
- **Date/Time**: Payment date and time visible
- **Transaction ID**: Transaction reference number
- **Payment Status**: Success/failure status

### Upload Process
- **Multiple Screenshots**: Upload multiple if needed
- **Descriptive Names**: Use descriptive file names
- **Quick Upload**: Upload immediately after payment
- **Verification Check**: Check verification status

## Troubleshooting

### Common Issues
- **Upload Failed**: Check file size and format
- **Verification Failed**: Ensure clear screenshot
- **Low Confidence**: Improve image quality
- **Manual Review**: Contact host for review

### Solutions
- **Retake Screenshots**: Take clearer screenshots
- **Check Format**: Use supported image formats
- **Reduce Size**: Compress large images
- **Contact Support**: Reach out for help

### Support Options
- **Help Documentation**: Check help articles
- **Contact Host**: Message event host directly
- **Technical Support**: Contact platform support
- **Community Help**: Ask community for assistance

## Security & Privacy

### Data Protection
- **Encrypted Storage**: All images encrypted
- **Secure Processing**: Secure AI processing
- **Access Control**: Limited data access
- **Data Retention**: Limited retention periods

### Privacy Compliance
- **GDPR Compliance**: Follow data protection laws
- **Data Minimization**: Collect minimal data
- **User Consent**: Clear consent for processing
- **Data Deletion**: Automatic data cleanup

### Security Measures
- **Secure Upload**: HTTPS for all uploads
- **Virus Scanning**: Scan uploaded files
- **Access Logging**: Complete access audit
- **Fraud Detection**: Detect suspicious activity',
    'Complete guide to AI-powered payment verification system',
    'payments',
    ARRAY['ai', 'verification', 'screenshots', 'validation'],
    6
);


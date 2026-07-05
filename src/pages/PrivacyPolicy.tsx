import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const PrivacyPolicy = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen w-full bg-white dark:bg-black">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <Button
                    variant="ghost"
                    onClick={() => navigate(-1)}
                    className="mb-6 -ml-2"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back
                </Button>

                <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-4">
                    Privacy Policy
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
                    Last Updated: February 7, 2026
                </p>

                <div className="prose prose-gray dark:prose-invert max-w-none">
                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            1. Information We Collect
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            When you use Nexus Events, we collect the following information:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li><strong>Account Information:</strong> Email address, name, and profile photo when you register</li>
                            <li><strong>Event Data:</strong> Events you create, attend, or show interest in</li>
                            <li><strong>Payment Information:</strong> Payment verification screenshots and transaction details for paid events</li>
                            <li><strong>Usage Data:</strong> How you interact with our platform, including page views and feature usage</li>
                            <li><strong>Device Information:</strong> Browser type, IP address, and device identifiers</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            2. How We Use Your Information
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            We use the collected information to:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Provide and maintain our event management services</li>
                            <li>Process event registrations and payment verifications</li>
                            <li>Send event reminders and important notifications</li>
                            <li>Improve and personalize your experience</li>
                            <li>Communicate with you about updates and features</li>
                            <li>Ensure platform security and prevent fraud</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            3. Data Sharing and Disclosure
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            We do not sell your personal information. We may share your data with:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li><strong>Event Organizers:</strong> Your name and contact details when you register for their events</li>
                            <li><strong>Service Providers:</strong> Third-party services that help us operate (e.g., Supabase for database, Google for AI services)</li>
                            <li><strong>Legal Requirements:</strong> When required by law or to protect our rights</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            4. Data Security
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            We implement industry-standard security measures to protect your data, including encryption, secure authentication, and regular security audits. However, no method of transmission over the internet is 100% secure.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            5. Your Rights
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            You have the right to:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Access and download your personal data</li>
                            <li>Request correction of inaccurate data</li>
                            <li>Request deletion of your account and data</li>
                            <li>Opt-out of marketing communications</li>
                            <li>Object to certain data processing activities</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            6. Cookies and Tracking
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            We use cookies and similar technologies to enhance your experience, analyze usage patterns, and remember your preferences. You can control cookie settings through your browser.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            7. Children's Privacy
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            Nexus Events is not intended for users under 13 years of age. We do not knowingly collect personal information from children.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            8. Changes to This Policy
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            We may update this Privacy Policy from time to time. We will notify you of significant changes via email or platform notification.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            9. Contact Us
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            If you have questions about this Privacy Policy, please contact us at:{" "}
                            <a href="mailto:team@nxsevents.in" className="text-blue-600 dark:text-blue-400 hover:underline">
                                team@nxsevents.in
                            </a>
                        </p>
                    </section>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPolicy;

import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const TermsAndConditions = () => {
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
                    Terms and Conditions
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
                    Last Updated: February 7, 2026
                </p>

                <div className="prose prose-gray dark:prose-invert max-w-none">
                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            1. Acceptance of Terms
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            By accessing and using Nexus Events ("the Platform"), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not use our services.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            2. User Accounts
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            To use certain features of the Platform, you must create an account. You agree to:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Provide accurate and complete information</li>
                            <li>Maintain the security of your account credentials</li>
                            <li>Notify us immediately of any unauthorized access</li>
                            <li>Accept responsibility for all activities under your account</li>
                            <li>Not share your account with others</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            3. Event Creation and Management
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            As an event organizer, you:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Are solely responsible for the accuracy of event information</li>
                            <li>Must comply with all applicable laws and regulations</li>
                            <li>Agree not to create fraudulent or misleading events</li>
                            <li>Are responsible for managing attendee communications</li>
                            <li>Must honor all confirmed registrations</li>
                            <li>Agree to handle payment verification fairly and promptly</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            4. Event Attendance
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            As an attendee, you agree to:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Provide accurate registration information</li>
                            <li>Comply with event-specific rules and requirements</li>
                            <li>Submit valid payment proof for paid events</li>
                            <li>Not share or transfer tickets without organizer permission</li>
                            <li>Behave respectfully towards organizers and other attendees</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            5. Payment and Refunds
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            For paid events:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Payments are made directly to event organizers via UPI or offline methods</li>
                            <li>Nexus Events does not process or hold payments</li>
                            <li>Refund policies are set by individual event organizers</li>
                            <li>Payment verification is handled through AI-assisted screenshot validation</li>
                            <li>You are responsible for submitting valid payment proof</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            6. Prohibited Activities
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300 mb-4">
                            You may not:
                        </p>
                        <ul className="list-disc pl-6 text-gray-700 dark:text-gray-300 space-y-2">
                            <li>Use the Platform for illegal purposes</li>
                            <li>Impersonate others or provide false information</li>
                            <li>Harass, abuse, or harm other users</li>
                            <li>Attempt to gain unauthorized access to the Platform</li>
                            <li>Distribute spam, viruses, or malicious code</li>
                            <li>Scrape or collect user data without permission</li>
                            <li>Violate intellectual property rights</li>
                        </ul>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            7. Content Ownership
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            You retain ownership of content you create on the Platform. By posting content, you grant Nexus Events a non-exclusive, worldwide license to use, display, and distribute your content in connection with the Platform's operation.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            8. Disclaimer of Warranties
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            The Platform is provided "as is" without warranties of any kind. We do not guarantee uninterrupted access, accuracy of information, or freedom from errors. Event organizers are solely responsible for their events.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            9. Limitation of Liability
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            Nexus Events shall not be liable for any indirect, incidental, or consequential damages arising from your use of the Platform. Our total liability shall not exceed the amount you paid (if any) to use the Platform.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            10. Termination
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            We reserve the right to suspend or terminate your account at our discretion, with or without notice, for violations of these terms or for any other reason. You may also terminate your account at any time.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            11. Changes to Terms
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            We may modify these terms at any time. Continued use of the Platform after changes constitutes acceptance of the modified terms. We will notify users of significant changes.
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            12. Governing Law
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            These terms are governed by the laws of India. Any disputes shall be resolved in the courts of [Your Jurisdiction].
                        </p>
                    </section>

                    <section className="mb-8">
                        <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            13. Contact Information
                        </h2>
                        <p className="text-gray-700 dark:text-gray-300">
                            For questions about these Terms and Conditions, contact us at:{" "}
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

export default TermsAndConditions;

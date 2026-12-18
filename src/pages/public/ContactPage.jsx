import { useState } from 'react';
import { Mail, Phone, MapPin, Clock, Send, Info } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { appConfig } from '../../config/appConfig';

export function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [submissionNotice, setSubmissionNotice] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (submissionNotice) {
      setSubmissionNotice(null);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.message.trim()) {
      setSubmissionNotice({
        type: 'warning',
        title: 'Message Required',
        body: 'Please enter a message before submitting the feedback form.',
      });
      return;
    }

    setSubmissionNotice({
      type: 'info',
      title: 'Online Submission Not Enabled Yet',
      body: 'Thank you for your feedback. Online message delivery is currently being configured and will be enabled shortly. Your message was not transmitted.',
    });
  };

  return (
    <>
      <PageHeader
        eyebrow="Citizen Helpdesk & Feedback"
        title="Contact Us"
        description={`Reach out to the ${appConfig.brand.title} – ${appConfig.region.stateName} support desk or share citizen feedback.`}
      />

      <section className="py-6 sm:py-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left Column: Contact Information */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-7">
              <h2 className="text-xl font-bold text-[#1E293B]">
                General Contact Details
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                Official helpline and support details for {appConfig.brand.title} ({appConfig.region.stateName}) will be updated here once finalized.
              </p>

              <ul className="mt-6 space-y-4 text-sm text-[#1E293B]">
                <li className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Email
                    </p>
                    <p className="font-medium break-all">
                      {appConfig.contactPlaceholder.email}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Phone / Helpline
                    </p>
                    <p className="font-medium">{appConfig.contactPlaceholder.helpline}</p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Address
                    </p>
                    <p className="font-medium">{appConfig.contactPlaceholder.address}</p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Support Hours
                    </p>
                    <p className="font-medium">{appConfig.contactPlaceholder.hours}</p>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Feedback Form UI */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
              <h2 className="text-xl font-bold text-[#1E293B]">Citizen Feedback Form</h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Share suggestions about {appConfig.brand.title} ({appConfig.region.stateName}).
              </p>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>
                  Online message submission is currently being configured and will be enabled
                  soon.
                </span>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                    >
                      Email Address (Optional)
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="name@example.com"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                  >
                    Subject / Feedback Topic
                  </label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="e.g., Village information suggestion or portal feedback"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                  >
                    Message <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Write your feedback or question here..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:bg-white"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="md" leftIcon={Send}>
                    Submit Feedback
                  </Button>
                </div>
              </form>

              {submissionNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    submissionNotice.type === 'warning'
                      ? 'border-amber-300 bg-amber-50 text-amber-950'
                      : 'border-[#166534]/25 bg-emerald-50 text-[#14532D]'
                  }`}
                >
                  <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold">{submissionNotice.title}</p>
                    <p className="mt-1 leading-relaxed">{submissionNotice.body}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default ContactPage;

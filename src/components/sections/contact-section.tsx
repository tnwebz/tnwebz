"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { SITE_CONFIG } from "@/lib/seo-config";
import { trackConversionEvent } from "@/lib/analytics";

interface ProjectEnquiry {
  name: string;
  email: string;
  message: string;
  projectType: string[];
}

interface ContactSectionProps {
  /**
   * The title for the contact section.
   */
  title?: string;
  /**
   * The subtitle or main message for the introductory part.
   */
  mainMessage?: string;
  /**
   * The contact email to display.
   */
  contactEmail?: string;
  /**
   * Array of social media links. Each object should have an 'id', 'name', 'iconSrc', and 'href'.
   */
  socialLinks?: Array<{
    id: string;
    name: string;
    iconSrc: string;
    href: string;
  }>;
  /**
   * Callback function when the form is submitted.
   * @param data The form data.
   */
  onSubmit?: (data: ProjectEnquiry) => void;
}

const defaultSocialLinks = [
  {
    id: "1",
    name: "Instagram",
    iconSrc: "https://cdn.jsdelivr.net/npm/simple-icons@v5/icons/instagram.svg",
    href: "https://www.instagram.com/tnwebz?igsh=ZnZ3N3VtamJ2aGJ3",
  },
  {
    id: "2",
    name: "LinkedIn",
    iconSrc: "https://cdn.jsdelivr.net/npm/simple-icons@v5/icons/linkedin.svg",
    href: "https://www.linkedin.com/company/tnwebz/",
  },
  {
    id: "3",
    name: "YouTube",
    iconSrc: "https://cdn.jsdelivr.net/npm/simple-icons@v5/icons/youtube.svg",
    href: "https://www.youtube.com/@TNWebz",
  },
];

export const ContactSection: React.FC<ContactSectionProps> = ({
  title = "Tell us about your project",
  mainMessage = "Contact TNWebz",
  contactEmail = SITE_CONFIG.email,
  socialLinks = defaultSocialLinks,
  onSubmit,
}) => {
  const [formData, setFormData] = useState<ProjectEnquiry>({
    name: "",
    email: "",
    message: "",
    projectType: [] as string[],
  });


  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (type: string, checked: boolean) => {
    setFormData((prev) => {
      const currentTypes = prev.projectType;
      if (checked) {
        return { ...prev, projectType: [...currentTypes, type] };
      } else {
        return { ...prev, projectType: currentTypes.filter((t) => t !== type) };
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.(formData);
    trackConversionEvent("project_enquiry_click", {
      enquiry_channel: "whatsapp_form",
    });

    const message =
      `*NEW CONTACT INQUIRY via TNWebz Website*\n\n` +
      `*Name:* ${formData.name.trim()}\n` +
      `*Email:* ${formData.email.trim()}\n` +
      `*Message:* ${formData.message.trim()}\n` +
      `*Looking for:* ${
        formData.projectType.length > 0 ? formData.projectType.join(", ") : "General Inquiry"
      }\n\n` +
      `---\n*Sent from TNWebz Contact Form*`;

    window.location.assign("https://wa.me/918608113558?text=" + encodeURIComponent(message));
  };

  const projectTypeOptions = [
    "Website",
    "Mobile App",
    "Web App",
    "Custom Software",
    "E-Commerce",
    "Brand Identity",
    "3D & Animation",
    "Social Media Marketing",
    "Brand Strategy & Consulting",
    "Other",
  ];

  return (
    <section
      id="contact"
      className="relative min-h-screen w-full overflow-hidden bg-background"
    >
      {/* Main Content Overlay */}
      <div className="relative z-10 flex flex-col items-center justify-between w-full h-full p-4 md:p-8 lg:p-12">
        {/* Main Section - Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full max-w-7xl p-4 md:p-8 rounded-xl flex-grow">
          {/* Left Side: Title */}
          <div className="flex flex-col justify-end p-4 lg:p-8">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground leading-tight drop-shadow-lg max-w-lg">
              {title}
            </h2>
          </div>

          {/* Right Side: Contact Form */}
          <div className="bg-background/90 p-6 md:p-8 rounded-lg shadow-xl border border-border">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              {mainMessage}
            </h2>

            {/* Email & Socials */}
            <div className="mb-6">
              <p className="text-muted-foreground mb-2">Mail us at</p>
              <a
                href={`mailto:${contactEmail}`}
                className="text-primary hover:underline font-medium"
              >
                {contactEmail}
              </a>
              <div className="flex items-center space-x-3 mt-4">
                <span className="text-muted-foreground">OR</span>
                {socialLinks.map((link) => (
                  <Button key={link.id} variant="outline" size="icon" asChild>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={link.name}
                    >
                      <img
                        src={link.iconSrc}
                        alt=""
                        width={16}
                        height={16}
                        loading="lazy"
                        className="h-4 w-4 dark:invert"
                      />
                    </a>
                  </Button>
                ))}
              </div>
            </div>

            <hr className="my-6 border-border" />

            {/* Form */}
            <noscript><style>{"#whatsapp-enquiry { display: none }"}</style><a href="https://wa.me/918608113558" className="underline">Start a WhatsApp enquiry</a></noscript>
            <form id="whatsapp-enquiry" method="post" onSubmit={handleSubmit} data-enquiry-channel="whatsapp" className="space-y-6">
              <p className="text-muted-foreground">Prepare your message here, then review and send it in WhatsApp.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Your name</Label>
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    placeholder="Your name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    autoComplete="email"
                    type="email"
                    placeholder="Email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">
                  Briefly describe your project idea...
                </Label>
                <Textarea
                  id="message"
                  name="message"
                  placeholder="Briefly describe your project idea..."
                  className="min-h-[80px]"
                  value={formData.message}
                  onChange={handleChange}
                  required
                />
              </div>

              <fieldset className="space-y-4">
                <legend className="text-muted-foreground">Which services are you interested in?</legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {projectTypeOptions.map((option) => (
                    <div key={option} className="flex items-center space-x-2">
                      <Checkbox
                        id={option.replace(/\s/g, "-").toLowerCase()}
                        checked={formData.projectType.includes(option)}
                        onCheckedChange={(checked) =>
                          handleCheckboxChange(option, checked as boolean)
                        }
                      />
                      <Label
                        htmlFor={option.replace(/\s/g, "-").toLowerCase()}
                        className="text-sm font-normal"
                      >
                        {option}
                      </Label>
                    </div>
                  ))}
                </div>
              </fieldset>

              <Button
                type="submit"
                className="w-full text-white bg-zinc-900 hover:bg-zinc-800"
              >
                Continue to WhatsApp
              </Button>
            </form>
          </div>
        </div>
      </div>

    </section>
  );
};

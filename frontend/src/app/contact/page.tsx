"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, MessageSquare, Send } from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNav } from "@/components/layout/PublicNav";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicNav />
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8 w-full">
        <div className="space-y-3">
          <Badge variant="blue">Contact</Badge>
          <h1 className="font-heading font-extrabold text-4xl text-ink">Get in Touch</h1>
          <p className="text-base text-ink-secondary">
            Questions about BriefReady X, enterprise deployment, or Hackathon evaluation? Send us a
            note below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 md:col-span-2">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#27B889] mx-auto" />
                <h2 className="font-heading font-bold text-xl text-ink">Message Received</h2>
                <p className="text-sm text-ink-secondary">
                  Thank you, {name}. Your inquiry has been logged for our engineering team.
                </p>
                <Button variant="outline" onClick={() => { setSubmitted(false); setMessage(""); }}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Full Name</label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Work Email</label>
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@agency.dev" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Message</label>
                  <Textarea rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us about your team or workflow..." />
                </div>
                <Button type="submit">
                  <Send className="w-4 h-4" /> Send Message
                </Button>
              </form>
            )}
          </Card>

          <div className="space-y-4">
            <Card className="p-5 space-y-2">
              <Mail className="w-5 h-5 text-[#4169E1]" />
              <h3 className="font-heading font-semibold text-sm text-ink">Direct Support</h3>
              <p className="text-xs text-ink-secondary">support@briefreadyx.dev</p>
            </Card>
            <Card className="p-5 space-y-2">
              <MessageSquare className="w-5 h-5 text-[#27B889]" />
              <h3 className="font-heading font-semibold text-sm text-ink">Workspace Access</h3>
              <p className="text-xs text-ink-secondary">
                Sign in or create an account to analyze requirements and access your stored project briefs.
              </p>
            </Card>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

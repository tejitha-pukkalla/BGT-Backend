const Contact = require('../models/Contact');
const nodemailer = require('nodemailer');

// Configure email transporter
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

// @desc    Create new contact enquiry
// @route   POST /api/contacts
// @access  Public
exports.createContact = async (req, res, next) => {
  try {
    const { name, email, phone, company, subject, message, pillarInterest, planInterest } = req.body;

    // Get client IP and user agent
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent');

    // Create contact entry
    const contact = await Contact.create({
      name,
      email,
      phone,
      company,
      subject,
      message,
      pillarInterest,
      planInterest,
      ipAddress,
      userAgent,
    });

    // Send confirmation email to user
    const userEmailOptions = {
      from: `BGT Super App <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Thank you for contacting BGT - Enquiry Received',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #2dd4bf 0%, #6366f1 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">BGT Super App</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Hi ${name},</h2>
            <p style="color: #4b5563; line-height: 1.6;">
              Thank you for reaching out to us! We've received your enquiry and our team will get back to you within 24 hours.
            </p>
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #2dd4bf; margin-top: 0;">Your Enquiry Details:</h3>
              <p style="margin: 8px 0;"><strong>Subject:</strong> ${subject}</p>
              <p style="margin: 8px 0;"><strong>Interest:</strong> ${pillarInterest}</p>
              <p style="margin: 8px 0;"><strong>Plan:</strong> ${planInterest}</p>
            </div>
            <p style="color: #4b5563;">
              In the meantime, feel free to explore our platform at 
              <a href="${process.env.FRONTEND_URL}" style="color: #2dd4bf;">www.bgt.com</a>
            </p>
            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
            <p style="color: #9ca3af; font-size: 14px;">
              This is an automated message. Please do not reply to this email.
            </p>
          </div>
        </div>
      `,
    };

    // Send notification email to admin
    const adminEmailOptions = {
      from: `BGT Contact Form <${process.env.EMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL,
      subject: `🔔 New Contact Form Submission - ${subject}`,
      html: `
        <div style="font-family: Arial, sans-serif;">
          <h2 style="color: #2dd4bf;">New Contact Form Submission</h2>
          <div style="background: #f3f4f6; padding: 20px; border-radius: 8px;">
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Phone:</strong> ${phone || 'Not provided'}</p>
            <p><strong>Company:</strong> ${company || 'Not provided'}</p>
            <p><strong>Subject:</strong> ${subject}</p>
            <p><strong>Pillar Interest:</strong> ${pillarInterest}</p>
            <p><strong>Plan Interest:</strong> ${planInterest}</p>
            <hr>
            <p><strong>Message:</strong></p>
            <p style="white-space: pre-wrap;">${message}</p>
            <hr>
            <p style="font-size: 12px; color: #6b7280;">
              IP: ${ipAddress}<br>
              User Agent: ${userAgent}<br>
              Submitted: ${new Date().toLocaleString()}
            </p>
          </div>
        </div>
      `,
    };

    // Send emails (non-blocking)
    transporter.sendMail(userEmailOptions).catch(err => console.error('Email error:', err));
    transporter.sendMail(adminEmailOptions).catch(err => console.error('Admin email error:', err));

    res.status(201).json({
      success: true,
      message: 'Thank you! Your enquiry has been submitted successfully. We will contact you soon.',
      data: {
        id: contact._id,
        name: contact.name,
        email: contact.email,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all contacts (Admin only - implement auth later)
// @route   GET /api/contacts
// @access  Private
exports.getAllContacts = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const query = status ? { status } : {};
    const skip = (page - 1) * limit;

    const contacts = await Contact.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Contact.countDocuments(query);

    res.status(200).json({
      success: true,
      count: contacts.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: contacts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single contact by ID
// @route   GET /api/contacts/:id
// @access  Private
exports.getContactById = async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
    }

    res.status(200).json({
      success: true,
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update contact status
// @route   PATCH /api/contacts/:id/status
// @access  Private
exports.updateContactStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Contact status updated',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete contact
// @route   DELETE /api/contacts/:id
// @access  Private
exports.deleteContact = async (req, res, next) => {
  try {
    const contact = await Contact.findByIdAndDelete(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Contact deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
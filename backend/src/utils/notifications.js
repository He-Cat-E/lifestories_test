const twilio = require("twilio");
const sgMail = require("@sendgrid/mail");

// Initialize Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Initialize SendGrid
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// Send SMS verification using Twilio Verify
// Note: Configure your Twilio Verify service to use 4-digit codes in the Twilio console
const sendVerificationSMS = async (phoneNumber, code = null) => {
  try {
    console.log("Sending verification SMS to:", phoneNumber);
    console.log(
      "TWILIO_VERIFY_SERVICE_SID:",
      process.env.TWILIO_VERIFY_SERVICE_SID
    );
    // Use Twilio Verify service instead of direct SMS
    const verification = await twilioClient.verify.v2
      .services(process.env.TWILIO_VERIFY_SERVICE_SID)
      .verifications.create({
        to: phoneNumber,
        channel: "sms",
      });

    console.log("Verification sent successfully:", verification.sid);
    return {
      success: true,
      sid: verification.sid,
      status: verification.status,
    };
  } catch (error) {
    console.error("SMS verification failed:", error);
    throw new Error("Failed to send verification SMS");
  }
};

// Verify SMS code using Twilio Verify
const verifySMSCode = async (phoneNumber, code) => {
  try {
    const verificationCheck = await twilioClient.verify.v2
      .services(process.env.TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({
        to: phoneNumber,
        code: code,
      });

    console.log("Verification check result:", verificationCheck.status);
    return {
      success: true,
      status: verificationCheck.status,
      valid: verificationCheck.status === "approved",
    };
  } catch (error) {
    console.error("SMS verification check failed:", error);
    throw new Error("Failed to verify SMS code");
  }
};

// Send email verification using SendGrid
const sendVerificationEmail = async (email, token, type = "verification") => {
  try {
    let subject, html, emailText;

    switch (type) {
      case "verification":
        subject = "Verify Your LifeStories Account";
        html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Welcome to LifeStories!</h2>
            <p>Please click the link below to verify your email address:</p>
            <a href="${process.env.FRONTEND_URL}/verify-email?token=${token}" 
               style="display: inline-block; background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0;">
              Verify Email
            </a>
            <p>This link will expire in 24 hours.</p>
            <p>If you didn't create an account, please ignore this email.</p>
          </div>
        `;
        break;

      case "password-reset":
        subject = "Reset Your LifeStories Password";
        html = `
          <div style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; background-color: #f5f5f5; line-height: 1.6;">
            <div style="max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px;">
                <h1 style="font-size: 86px; font-weight: 300; color: #ff7b7b; margin: 0; letter-spacing: -1px;">LifeStories</h1>
              </div>
              <div style="background-color: white; margin-top: 20px; padding: 40px 80px; border-radius: 12px;">
                <div style="font-size: 16px; color: #333; margin-bottom: 20px; font-weight: 500;">Password Reset Request</div>                    
                <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                  We received a request to reset your password for your LifeStories account.
                </div>                    
                <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                  Click the button below to create a new password. This link will expire in 1 hour for your security.
                </div>                    
                <div style="text-align: center; margin-top: 30px;">
                  <a href="${process.env.FRONTEND_URL}/reset-password?token=${token}" style="display: inline-block; background-color: #6b7280; color: white; padding: 12px 24px; text-decoration: none; border-radius: 25px; font-size: 14px; font-weight: 500; text-align: center;">Reset Password →</a>
                </div>
                <div style="font-size: 14px; color: #888; margin-top: 30px; line-height: 1.5; text-align: center;">
                  If you didn't request this password reset, please ignore this email. Your password will remain unchanged.
                </div>
              </div>
              <div style="background-color: white; padding: 40px 80px; margin: 40px 0px; border-radius: 12px; text-align: center;">
                <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                  This email was sent to you because a password reset was requested for your LifeStories account. If you have any concerns, please contact our support team.
                </div>                    
                <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                  We take your privacy seriously. To learn how we collect, use, and protect your personal information, please read our <a href="#" style="color: #ff7b7b; text-decoration: none;">Privacy Policy</a>.
                </div>                    
                <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                  LifeStories is a trading name of XX Limited, a private limited company registered in England and Wales (Company No. [12345678]), with its registered office at [Your Company Address].
                </div>
              </div>        
          </div>
          </div>`;
        break;

      default:
        subject = "LifeStories Notification";
        html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">LifeStories Notification</h2>
            <p>You have a new notification from LifeStories.</p>
          </div>
        `;
    }

    const msg = {
      to: email,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME,
      },
      subject: subject,
      html: html,
    };

    const response = await sgMail.send(msg);
    console.log("Email sent successfully:", response[0].statusCode);
    return { success: true };
  } catch (error) {
    console.error("Email sending failed:", error);
    throw new Error("Failed to send email");
  }
};

// Send welcome email using SendGrid
const sendWelcomeEmail = async (email, name) => {
  try {
    const msg = {
      to: email,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME,
      },
      subject: "Welcome to LifeStories!",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to LifeStories, ${name}!</h2>
          <p>Thank you for joining our community. Start sharing your life stories today!</p>
          
          <h3 style="color: #555;">Here are some things you can do:</h3>
          <ul style="color: #666;">
            <li>Create your first story</li>
            <li>Upload photos and videos</li>
            <li>Connect with family and friends</li>
            <li>Explore other stories</li>
          </ul>
          
          <p style="margin-top: 30px;">Happy storytelling!</p>
          <p style="color: #888; font-size: 14px;">The LifeStories Team</p>
        </div>
      `,
    };

    const response = await sgMail.send(msg);
    console.log("Welcome email sent:", response[0].statusCode);
    return { success: true };
  } catch (error) {
    console.error("Welcome email failed:", error);
    throw new Error("Failed to send welcome email");
  }
};

// Send story notification using SendGrid
const sendStoryNotification = async (email, storyTitle, authorName) => {
  try {
    const msg = {
      to: email,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME,
      },
      subject: `New Story: ${storyTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">New Story Available</h2>
          <p>${authorName} has shared a new story: <strong>"${storyTitle}"</strong></p>
          <a href="${process.env.FRONTEND_URL}/stories" 
             style="display: inline-block; background-color: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0;">
            View Story
          </a>
        </div>
      `,
    };

    const response = await sgMail.send(msg);
    console.log("Story notification sent:", response[0].statusCode);
    return { success: true };
  } catch (error) {
    console.error("Story notification failed:", error);
    throw new Error("Failed to send story notification");
  }
};

// Send invitation email using SendGrid
const sendInvitationEmail = async (email, invitationData) => {
  try {
    const { firstName, relationship, childName, invitationUrl } =
      invitationData;

    // Create personalized content based on relationship
    let relationshipText = "",
      emailText = "", subject = "";

    if (relationship) {
      switch (relationship.toLowerCase()) {
        case "daughter":
          relationshipText = "Your daughter";
          break;
        case "son":
          relationshipText = "Your son";
          break;
        case "child":
          relationshipText = "Your child";
          break;
        case "mother":
          relationshipText = "Your mother";
          break;
        case "father":
          relationshipText = "Your father";
          break;
        case "sister":
          relationshipText = "Your sister";
          break;
        case "brother":
          relationshipText = "Your brother";
          break;
        case "wife":
          relationshipText = "Your wife";
          break;
        case "husband":
          relationshipText = "Your husband";
          break;
        case "friend":
          relationshipText = "Your friend";
          break;
        case "cousin":
          relationshipText = "Your cousin";
          break;
        case "aunt":
          relationshipText = "Your aunt";
          break;
        case "uncle":
          relationshipText = "Your uncle";
          break;
        case "grandmother":
          relationshipText = "Your grandmother";
          break;
        case "grandfather":
          relationshipText = "Your grandfather";
          break;
        case "niece":
          relationshipText = "Your niece";
          break;
        case "nephew":
          relationshipText = "Your nephew";
          break;
        default:
          relationshipText = "Your family member";
      }
    }

    subject = `Hi. ${firstName}, you received Invitation from lifeStory`;

    if (relationship) {
      emailText = `<div style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; background-color: #f5f5f5; line-height: 1.6;">
          <div style="max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px;">
                  <h1 style="font-size: 86px; font-weight: 300; color: #ff7b7b; margin: 0; letter-spacing: -1px;">LifeStories</h1>
              </div>
              <div style="background-color: white; margin-top: 20px; padding: 40px 80px; border-radius: 12px;">
                  <div style="font-size: 16px; color: #333; margin-bottom: 20px; font-weight: 500;">Hi ${firstName},</div>                  
                  <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                      ${relationshipText}, ${childName}, has given you the gift of something truly special – an invitation to share your life stories through LifeStories.
                  </div>                  
                  <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                      Reflect on your life through thoughtful conversation and create a beautiful keepsake storybook, along with short audio stories, for your family to treasure forever.
                  </div>                  
                  <div style="font-size: 16px; color: #333; margin-bottom: 30px; font-weight: 500;">
                      Your stories deserve to be heard – and remembered.
                  </div>                  
                  <div style="text-align: center; margin-top: 30px;">
                      <a href="${invitationUrl}" style="display: inline-block; background-color: #6b7280; color: white; padding: 12px 24px; text-decoration: none; border-radius: 25px; font-size: 14px; font-weight: 500; text-align: center;">Get Started →</a>
                  </div>
              </div>
              <div style="background-color: white; padding: 40px 60px; margin: 40px 0px; border-radius: 12px;">
                  <div style="font-size: 32px; color: #6b7280; text-align: center; margin-bottom: 30px; font-weight: 400;">What is LifeStories?</div>                  
                  <div style="font-size: 32px; color: #333; text-align: center; margin: 0 40px 50px; line-height: 1.4; font-weight: 400;">
                      LifeStories is the easiest way to capture your life in a way your loved ones will treasure for generations.
                  </div>    
                  <table style="width: 100%; border-collapse: collapse; margin-bottom: 40px;">
                      <tr>
                          <td style="padding-bottom: 20px; vertical-align: top;">
                              <table style="width: 100%; border-collapse: collapse;">
                                  <tr>
                                      <td style="width: 40px; vertical-align: top; padding-top: 2px;">
                                          <div style="width: 16px; height: 24px; padding-left: 8px; background-color: #6b8e7f; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 14px; text-align: center; line-height: 24px;">✓</div>
                                      </td>
                                      <td style="font-size: 18px; color: #555; font-weight: 500; vertical-align: top;">
                                          LifeStories Captures & Writes Your Story for You
                                      </td>
                                  </tr>
                              </table>
                          </td>
                      </tr>
                      <tr>
                          <td style="padding-bottom: 20px; vertical-align: top;">
                              <table style="width: 100%; border-collapse: collapse;">
                                  <tr>
                                      <td style="width: 40px; vertical-align: top; padding-top: 2px;">
                                          <div style="width: 16px; padding-left: 8px; height: 24px; background-color: #6b8e7f; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 14px; text-align: center; line-height: 24px;">✓</div>
                                      </td>
                                      <td style="font-size: 18px; color: #555; font-weight: 500; vertical-align: top;">
                                          Receive a Printed Book & Matching Audio Stories
                                      </td>
                                  </tr>
                              </table>
                          </td>
                      </tr>
                      <tr>
                          <td style="padding-bottom: 20px; vertical-align: top;">
                              <table style="width: 100%; border-collapse: collapse;">
                                  <tr>
                                      <td style="width: 40px; vertical-align: top; padding-top: 2px;">
                                          <div style="width: 16px; padding-left: 8px; height: 24px; background-color: #6b8e7f; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 14px; text-align: center; line-height: 24px;">✓</div>
                                      </td>
                                      <td style="font-size: 18px; color: #555; font-weight: 500; vertical-align: top;">
                                          Reflect Through Conversation at Your Own Pace
                                      </td>
                                  </tr>
                              </table>
                          </td>
                      </tr>
                  </table>
                  <div style="text-align: center; margin-top: 30px;">
                      <a href="${invitationUrl}" style="display: inline-block; background-color: #6b7280; color: white; padding: 12px 24px; text-decoration: none; border-radius: 25px; font-size: 14px; font-weight: 500; text-align: center;">Get Started →</a>
                  </div>
              </div>       
              <div style="background-color: white; padding: 40px 80px; margin: 40px 0px; border-radius: 12px; text-align: center;">
                  <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                      This email was sent to you by LifeStories because a family member provided your contact details to gift you a LifeStories subscription. If you'd prefer not to receive further emails, you can <a href="#" style="color: #ff7b7b; text-decoration: none;">unsubscribe here</a> or <a href="#" style="color: #ff7b7b; text-decoration: none;">update your preferences</a>.
                  </div>                  
                  <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                      We take your privacy seriously. To learn how we collect, use, and protect your personal information, please read our <a href="#" style="color: #ff7b7b; text-decoration: none;">Privacy Policy</a>.
                  </div>                  
                  <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                      LifeStories is a trading name of XX Limited, a private limited company registered in England and Wales (Company No. [12345678]), with its registered office at [Your Company Address].
                  </div>
              </div>
          </div>
      </div>`;
    }
    else{
      emailText = `
        <div style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; background-color: #f5f5f5; line-height: 1.6;">
            <div style="max-width: 600px; margin: 0 auto;">
                <div style="text-align: center; padding: 20px;">
                    <h1 style="font-size: 86px; font-weight: 300; color: #ff7b7b; margin: 0; letter-spacing: -1px;">LifeStories</h1>
                </div>
                <div style="background-color: white; margin-top: 20px; padding: 40px 80px; border-radius: 12px;">
                    <div style="font-size: 16px; color: #333; margin-bottom: 20px; font-weight: 500;">Hi ${firstName},</div>                    
                    <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                        Thank you for choosing LifeStories - a truly meaningful gift to yourself and your family.
                    </div>                    
                    <div style="font-size: 16px; color: #555; margin-bottom: 25px; line-height: 1.6;">
                        Reflect on your life through thoughtful conversation and create a beautiful keepsake storybook, along with short audio stories, for your family to treasure forever.
                    </div>                    
                    <div style="font-size: 16px; color: #333; margin-bottom: 30px; font-weight: 500;">
                        Your stories deserve to be heard – and remembered.
                    </div>                    
                    <div style="text-align: center; margin-top: 30px;">
                        <a href="${invitationUrl}" style="display: inline-block; background-color: #6b7280; color: white; padding: 12px 24px; text-decoration: none; border-radius: 25px; font-size: 14px; font-weight: 500; text-align: center;">Get Started →</a>
                    </div>
                </div>
                <div style="background-color: white; padding: 40px 80px; margin: 40px 0px; border-radius: 12px; text-align: center;">
                    <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                        This email was sent to you by LifeStories because a family member provided your contact details to gift you a LifeStories subscription. If you'd prefer not to receive further emails, you can <a href="#" style="color: #ff7b7b; text-decoration: none;">unsubscribe here</a> or <a href="#" style="color: #ff7b7b; text-decoration: none;">update your preferences</a>.
                    </div>                    
                    <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                        We take your privacy seriously. To learn how we collect, use, and protect your personal information, please read our <a href="#" style="color: #ff7b7b; text-decoration: none;">Privacy Policy</a>.
                    </div>                    
                    <div style="font-size: 14px; color: #888; line-height: 1.5; margin-bottom: 15px;">
                        LifeStories is a trading name of XX Limited, a private limited company registered in England and Wales (Company No. [12345678]), with its registered office at [Your Company Address].
                    </div>
                </div>        
            </div>
        </div>`
    }

    const msg = {
      to: email,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME,
      },
      subject: subject,
      html: emailText,
    };

    const response = await sgMail.send(msg);
    console.log("Invitation email sent successfully:", response[0].statusCode);
    return { success: true };
  } catch (error) {
    console.error("Invitation email failed:", error);
    throw new Error("Failed to send invitation email");
  }
};

module.exports = {
  sendVerificationSMS,
  verifySMSCode,
  sendVerificationEmail,
  sendWelcomeEmail,
  sendStoryNotification,
  sendInvitationEmail,
};

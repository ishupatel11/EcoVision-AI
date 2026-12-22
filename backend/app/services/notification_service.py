import asyncio
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from loguru import logger
from typing import Optional

from app.config import settings


class NotificationService:

    def _build_email_message(self, to: str, subject: str, html_body: str) -> MIMEMultipart:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.EMAILS_FROM_NAME} <{settings.EMAILS_FROM_EMAIL}>"
        msg["To"] = to
        msg.attach(MIMEText(html_body, "html"))
        return msg

    @staticmethod
    def _smtp_configured() -> bool:
        user = (settings.SMTP_USER or "").strip()
        pwd = (settings.SMTP_PASSWORD or "").strip()
        return bool(user and pwd and user != "your@gmail.com" and not pwd.startswith("your_"))

    def _send_email_sync(self, to: str, subject: str, html_body: str) -> bool:
        msg = self._build_email_message(to, subject, html_body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.ehlo()
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.EMAILS_FROM_EMAIL, to, msg.as_string())
        return True

    async def send_email(self, to: str, subject: str, html_body: str) -> bool:
        if not self._smtp_configured():
            logger.debug(f"SMTP not configured; skipping email '{subject}' to {to}")
            return False
        try:
            await asyncio.to_thread(self._send_email_sync, to, subject, html_body)
            logger.info(f"Email sent to {to}: {subject}")
            return True
        except Exception as e:
            logger.warning(f"Email send failed to {to}: {e}")
            return False

    async def send_welcome_email(self, user_email: str, user_name: str) -> bool:
        html = f"""
        <html><body style="font-family:sans-serif;background:#0f172a;color:#e2e8f0;padding:24px;">
          <h1 style="color:#22c55e">Welcome to EcoVision AI 🌿</h1>
          <p>Hi {user_name},</p>
          <p>Welcome! You're now part of the movement toward a cleaner planet.</p>
          <p>Start scanning waste and earn Green Points!</p>
          <a href="https://ecovision.ai/detect" style="background:#22c55e;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;">Start Scanning</a>
          <p style="margin-top:32px;font-size:12px;color:#64748b">EcoVision AI Team</p>
        </body></html>
        """
        return await self.send_email(user_email, "Welcome to EcoVision AI! 🌱", html)

    async def send_detection_report(
        self,
        user_email: str,
        user_name: str,
        waste_type: str,
        recyclable: bool,
        carbon_saved: float,
        green_points: int,
    ) -> bool:
        status_color = "#22c55e" if recyclable else "#ef4444"
        status_text = "Recyclable ♻️" if recyclable else "Non-Recyclable"
        html = f"""
        <html><body style="font-family:sans-serif;background:#0f172a;color:#e2e8f0;padding:24px;">
          <h2 style="color:#22c55e">Waste Detection Report</h2>
          <p>Hi {user_name}, here's your latest scan:</p>
          <table style="border-collapse:collapse;width:100%;margin:16px 0;">
            <tr><td style="padding:8px;border:1px solid #334155;">Detected Waste</td><td style="padding:8px;border:1px solid #334155;font-weight:bold">{waste_type}</td></tr>
            <tr><td style="padding:8px;border:1px solid #334155;">Status</td><td style="padding:8px;border:1px solid #334155;color:{status_color}">{status_text}</td></tr>
            <tr><td style="padding:8px;border:1px solid #334155;">CO₂ Saved</td><td style="padding:8px;border:1px solid #334155;">{carbon_saved:.3f} kg</td></tr>
            <tr><td style="padding:8px;border:1px solid #334155;">Green Points Earned</td><td style="padding:8px;border:1px solid #334155;color:#22c55e">+{green_points} pts</td></tr>
          </table>
          <p>Keep scanning to make a bigger impact! 🌍</p>
        </body></html>
        """
        return await self.send_email(user_email, f"You scanned: {waste_type} | EcoVision AI", html)

    async def send_weekly_reminder(self, user_email: str, user_name: str, points: int) -> bool:
        html = f"""
        <html><body style="font-family:sans-serif;background:#0f172a;color:#e2e8f0;padding:24px;">
          <h2 style="color:#22c55e">Your Weekly Eco Recap 🌿</h2>
          <p>Hi {user_name}, you have <strong style="color:#22c55e">{points} Green Points</strong>!</p>
          <p>Keep up the great work. Every scan helps reduce waste and save the planet.</p>
          <a href="https://ecovision.ai/detect" style="background:#22c55e;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;">Scan Today</a>
        </body></html>
        """
        return await self.send_email(user_email, "Weekly Eco Reminder 🌱", html)


notification_service = NotificationService()

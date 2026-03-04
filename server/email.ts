import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

// Configuração do transportador de email
let transporter: Transporter | null = null;

/**
 * Inicializa o transportador de email
 * Usa variáveis de ambiente para configuração
 */
export function initializeEmailTransporter() {
  // Configuração padrão para desenvolvimento (usando Ethereal Email)
  // Em produção, use um serviço real como Gmail, SendGrid, etc.
  
  const emailConfig = {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true', // true para 465, false para outros portos
    auth: {
      user: process.env.EMAIL_USER || 'seu-email@gmail.com',
      pass: process.env.EMAIL_PASSWORD || 'sua-senha-app',
    },
  };

  transporter = nodemailer.createTransport(emailConfig);
  console.log('Email transporter initialized');
}

/**
 * Envia email de notificação para devedor
 */
export async function enviarEmailNotificacao(
  emailDevedor: string,
  nomeDevedor: string,
  valorDivida: number,
  tipoDivida: string,
  dataVencimento?: string
) {
  if (!transporter) {
    initializeEmailTransporter();
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background-color: #0a7ea4; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { padding: 20px; }
          .alert { background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 4px; margin: 20px 0; }
          .valor { font-size: 24px; font-weight: bold; color: #0a7ea4; }
          .footer { background-color: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background-color: #0a7ea4; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Notificação de Dívida Ativa</h1>
          </div>
          <div class="content">
            <p>Prezado(a) <strong>${nomeDevedor}</strong>,</p>
            
            <p>Informamos que você possui uma dívida ativa registrada em nosso sistema:</p>
            
            <div class="alert">
              <p><strong>Tipo de Dívida:</strong> ${tipoDivida}</p>
              <p><strong>Valor:</strong> <span class="valor">R$ ${valorDivida.toFixed(2).replace('.', ',')}</span></p>
              ${dataVencimento ? `<p><strong>Data de Vencimento:</strong> ${dataVencimento}</p>` : ''}
            </div>
            
            <p>Solicitamos que regularize sua situação o quanto antes. Caso já tenha realizado o pagamento, favor desconsiderar este aviso.</p>
            
            <p>Para mais informações ou para realizar o pagamento, entre em contato com nosso departamento de arrecadação.</p>
            
            <p>Atenciosamente,<br>
            <strong>Departamento de Arrecadação</strong><br>
            Gestão Municipal</p>
          </div>
          <div class="footer">
            <p>Este é um email automático. Não responda a este endereço.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const info = await transporter!.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@municipio.gov.br',
      to: emailDevedor,
      subject: `Notificação de Dívida Ativa - ${tipoDivida}`,
      html: htmlContent,
    });

    console.log('Email enviado:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Erro ao enviar email:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * Envia email de alerta crítico para devedor
 */
export async function enviarEmailAlertaCritico(
  emailDevedor: string,
  nomeDevedor: string,
  valorDivida: number,
  tipoDivida: string,
  diasVencido: number
) {
  if (!transporter) {
    initializeEmailTransporter();
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background-color: #dc3545; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { padding: 20px; }
          .alert { background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 4px; margin: 20px 0; color: #721c24; }
          .valor { font-size: 24px; font-weight: bold; color: #dc3545; }
          .footer { background-color: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; border-radius: 0 0 8px 8px; }
          .warning { color: #dc3545; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ ALERTA CRÍTICO - Dívida Vencida</h1>
          </div>
          <div class="content">
            <p>Prezado(a) <strong>${nomeDevedor}</strong>,</p>
            
            <p>Informamos que sua dívida ativa encontra-se <span class="warning">VENCIDA há ${diasVencido} dias</span>:</p>
            
            <div class="alert">
              <p><strong>Tipo de Dívida:</strong> ${tipoDivida}</p>
              <p><strong>Valor:</strong> <span class="valor">R$ ${valorDivida.toFixed(2).replace('.', ',')}</span></p>
              <p><strong>Dias em Atraso:</strong> <span class="warning">${diasVencido} dias</span></p>
            </div>
            
            <p><strong>AÇÃO IMEDIATA NECESSÁRIA:</strong></p>
            <p>Solicitamos que regularize sua situação imediatamente para evitar ações legais e protestos.</p>
            
            <p>Caso tenha dúvidas ou necessite de informações adicionais, entre em contato conosco urgentemente.</p>
            
            <p>Atenciosamente,<br>
            <strong>Departamento de Arrecadação</strong><br>
            Gestão Municipal</p>
          </div>
          <div class="footer">
            <p>Este é um email automático. Não responda a este endereço.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const info = await transporter!.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@municipio.gov.br',
      to: emailDevedor,
      subject: `⚠️ ALERTA CRÍTICO - Dívida Vencida - ${tipoDivida}`,
      html: htmlContent,
    });

    console.log('Email de alerta crítico enviado:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Erro ao enviar email de alerta:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * Envia email de confirmação de pagamento
 */
export async function enviarEmailConfirmacaoPagamento(
  emailDevedor: string,
  nomeDevedor: string,
  valorPago: number,
  tipoDivida: string,
  dataPagamento: string
) {
  if (!transporter) {
    initializeEmailTransporter();
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background-color: #28a745; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { padding: 20px; }
          .success { background-color: #d4edda; border: 1px solid #c3e6cb; padding: 15px; border-radius: 4px; margin: 20px 0; color: #155724; }
          .valor { font-size: 24px; font-weight: bold; color: #28a745; }
          .footer { background-color: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; border-radius: 0 0 8px 8px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✓ Pagamento Confirmado</h1>
          </div>
          <div class="content">
            <p>Prezado(a) <strong>${nomeDevedor}</strong>,</p>
            
            <p>Confirmamos o recebimento de seu pagamento:</p>
            
            <div class="success">
              <p><strong>Tipo de Dívida:</strong> ${tipoDivida}</p>
              <p><strong>Valor Pago:</strong> <span class="valor">R$ ${valorPago.toFixed(2).replace('.', ',')}</span></p>
              <p><strong>Data do Pagamento:</strong> ${dataPagamento}</p>
            </div>
            
            <p>Agradecemos pela regularização de sua situação. Seu débito foi quitado com sucesso.</p>
            
            <p>Atenciosamente,<br>
            <strong>Departamento de Arrecadação</strong><br>
            Gestão Municipal</p>
          </div>
          <div class="footer">
            <p>Este é um email automático. Não responda a este endereço.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const info = await transporter!.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@municipio.gov.br',
      to: emailDevedor,
      subject: `✓ Confirmação de Pagamento - ${tipoDivida}`,
      html: htmlContent,
    });

    console.log('Email de confirmação de pagamento enviado:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Erro ao enviar email de confirmação:', error);
    return { success: false, error: String(error) };
  }
}

// Inicializar transportador ao carregar o módulo
initializeEmailTransporter();

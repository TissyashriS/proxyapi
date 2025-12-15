import 'dotenv/config';
import express from 'express';
import axios, { AxiosError } from 'axios';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

app.use(express.json());

// Get token from environment variable
const HUBSPOT_TOKEN = process.env.HUBSPOT_TOKEN;

// Store webhook history
interface WebhookLog {
  time: string;
  incomingData: any;
  hubspotPayload: any;
  hubspotResponse: any;
}
const webhookHistory: WebhookLog[] = [];

// Serve UI
app.get('/', (req, res) => {
  const html = readFileSync(join(__dirname, 'ui.html'), 'utf-8');
  res.type('html').send(html);
});

// API to get webhook history
app.get('/api/webhooks', (req, res) => {
  res.json([...webhookHistory].reverse());
});

// API to clear webhook history
app.delete('/api/webhooks', (req, res) => {
  webhookHistory.length = 0;
  res.json({ cleared: true });
});

app.post('/webhook', async (req, res) => {
  const incomingData = req.body;
  const data = req.body.data.data;
  console.log('received body data', req.body.data.data);
  
  const hubspotPayload = {
    properties: {
      email: data.email,
      firstname: data.name,
      phone: data.phone_number,
      hs_lead_status: 'NEW',
      lead_source: data.lead_source
    }
  };

  console.log('hubspotPayload', hubspotPayload);
  
  let hubspotResponse: any;
  
  try {
    const response = await axios.post(
      'https://api.hubapi.com/crm/v3/objects/contacts',
      hubspotPayload,
      {
        headers: {
          Authorization: `Bearer ${HUBSPOT_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    hubspotResponse = {
      success: true,
      hubspotId: response.data.id,
      data: response.data
    };

    // Store in history
    webhookHistory.push({
      time: new Date().toISOString(),
      incomingData,
      hubspotPayload,
      hubspotResponse
    });

    res.status(201).json({ success: true, hubspotId: response.data.id });
  } catch (err) {
    const error = err as AxiosError<any>;
    console.error(
      'HubSpot error occurred:',
      error.response?.status,
      JSON.stringify(error.response?.data, null, 2)
    );

    hubspotResponse = {
      success: false,
      status: error.response?.status,
      error: error.response?.data || error.message
    };

    // Store in history even on error
    webhookHistory.push({
      time: new Date().toISOString(),
      incomingData,
      hubspotPayload,
      hubspotResponse
    });

    res.status(500).json({
      success: false,
      error: error.response?.data || error.message
    });
  }
});

app.listen(3005, () => console.log('Server running on port 3005'));

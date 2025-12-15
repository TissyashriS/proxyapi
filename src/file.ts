import 'dotenv/config';
import express from 'express';
import axios, { AxiosError } from 'axios';

const app = express();

app.use(express.json());

// Get token from environment variable
const HUBSPOT_TOKEN = process.env.HUBSPOT_TOKEN;

app.post('/webhook', async (req, res) => {
  const data = req.body.data.data;
  console.log('received body data', req.body.data.data);
  
  const hubspotBody = {
    properties: {
      email: data.email,
      firstname: data.name,
      phone: data.phone_number,
      hs_lead_status: 'NEW',
      lead_source: data.lead_source
    }
  };

  console.log('hubspotBody', hubspotBody);
  
  try {
    const response = await axios.post(
      'https://api.hubapi.com/crm/v3/objects/contacts',
      hubspotBody,
      {
        headers: {
          Authorization: `Bearer ${HUBSPOT_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    res.status(201).json({ success: true, hubspotId: response.data.id });
  } catch (err) {
    const error = err as AxiosError<any>;
    console.error(
      'HubSpot error occurred:',
      error.response?.status,
      JSON.stringify(error.response?.data, null, 2)
    );
    res.status(500).json({
      success: false,
      error: error.response?.data || error.message
    });
  }
});

app.listen(3005, () => console.log('Server running on port 3005'));

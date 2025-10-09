export default async function handler(req, res) {
  // Set CORS headers for all requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS preflight request
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST requests for actual API calls
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { npcPersona, message, conversationHistory, lore } = req.body;
  const apiKey = process.env.CLAUDE_API_KEY;

  // Validate inputs
  if (!npcPersona || !message) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    // Build the system prompt with lore + persona
    const systemPrompt = `${lore}

---

CHARACTER INSTRUCTIONS:
${npcPersona}

Remember to stay in character and reference the world lore above when relevant. Keep your responses concise and engaging.`;

    // Prepare conversation history
    const messages = (conversationHistory || []).concat([{
      role: 'user',
      content: message
    }]);

    // Call Claude API
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 300,
        system: systemPrompt,
        messages: messages
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Claude API error:', errorData);
      return res.status(response.status).json({ 
        error: 'Claude API error',
        details: errorData 
      });
    }

    const data = await response.json();
    const reply = data.content[0].text;

    res.status(200).json({ 
      reply: reply,
      usage: data.usage
    });

  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ 
      error: 'Failed to communicate with NPC',
      message: error.message 
    });
  }
}

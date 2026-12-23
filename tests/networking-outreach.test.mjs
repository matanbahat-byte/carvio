import test from 'node:test';
import assert from 'node:assert/strict';
import { networkingOutreachAction } from '../lib/networking-outreach.ts';
import { generateOutreachMessage, messageSubject } from '../lib/decision-support.ts';
import { messageProvenance } from '../lib/message-provenance.ts';

const profile = { recipientType: 'Recruiter', tone: 'Warm & professional', intent: 'Request a conversation', recipientName: 'Ari', recipientEmail: '', role: 'Senior Product Designer', company: 'Lumen Studio', senderName: '', value: '', context: '' };

for (const language of ['he', 'en']) {
  test(`recorded introduction thanks starts a standalone draft without inventing a role (${language})`, () => {
    const next = networkingOutreachAction('Thank Ari for the introduction', language);
    assert.equal(next.intent, 'Thank them');
    const contact = { ...profile, ...next, standaloneContact: true };
    const body = generateOutreachMessage(contact, language);
    assert.match(body, /Ari/);
    assert.match(body, language === 'he' ? /תודה שחיברת בינינו/ : /making the introduction/);
    assert.doesNotMatch(body, /Senior Product Designer|Lumen Studio|opportunit|מועמדות|הזדמנו/);
    assert.equal(messageSubject(contact, language), language === 'he' ? 'תודה' : 'Thank you');
    assert.deepEqual(Object.keys(messageProvenance(contact, language).inputs), ['intent', 'tone', 'recipientName', 'context']);
  });

  test(`unknown or non-message actions need a goal, and known standalone requests avoid a job claim (${language})`, () => {
    for (const action of ['', 'Check in', 'Review portfolio, then thank Ari', 'Wait for a response', 'לעיין בקורות החיים']) assert.equal(networkingOutreachAction(action, language).intent, undefined);
    assert.equal(networkingOutreachAction('להודות לארי על ההיכרות', language).intent, 'Thank them');
    const next = networkingOutreachAction('Ask for a short call', language);
    assert.equal(next.intent, 'Request a conversation');
    const contact = { ...profile, ...next, standaloneContact: true };
    assert.doesNotMatch(generateOutreachMessage(contact, language), /Lumen|opportunit|הזדמנו/);
    assert.doesNotMatch(messageSubject(contact, language), /Lumen|opportunit|הזדמנו/);
  });

  test(`linked application retains the actual job and recipient (${language})`, () => {
    const linked = { ...profile, recipientName: 'Mina Chen', intent: 'Follow up after applying', context: 'Checking for an update after our earlier discussion' };
    assert.match(generateOutreachMessage(linked, language), /Mina Chen/);
    assert.match(generateOutreachMessage(linked, language), /Senior Product Designer/);
    assert.match(messageSubject(linked, language), /Lumen Studio/);
  });
}

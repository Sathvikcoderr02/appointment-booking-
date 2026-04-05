import 'dotenv/config';
import mongoose from 'mongoose';
import { Provider } from '../src/models/Provider.js';

const sample = [
  {
    name: 'Mira Chen',
    imageUrl:
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&q=80',
    category: 'Wellness & Therapy',
    tagline: 'Calm sessions, clear outcomes',
    bio: 'Licensed therapist focused on stress resilience and mindful scheduling. Sessions blend CBT techniques with practical routines you can use between visits.',
    rating: 4.9,
    reviewCount: 128,
    accentColor: '#5EEAD4',
  },
  {
    name: 'Jordan Ellis',
    imageUrl:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=800&q=80',
    category: 'Executive Coaching',
    tagline: 'Strategy that fits your calendar',
    bio: 'Former product lead helping founders prioritize ruthlessly. Book a power hour for roadmap reviews, stakeholder prep, or interview coaching.',
    rating: 4.8,
    reviewCount: 86,
    accentColor: '#A78BFA',
  },
  {
    name: 'Sofia Alvarez',
    imageUrl:
      'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800&q=80',
    category: 'Skincare & Aesthetics',
    tagline: 'Glow, without the guesswork',
    bio: 'Certified esthetician specializing in sensitive skin. Consultations include a personalized routine plan and follow-up check-ins.',
    rating: 5,
    reviewCount: 214,
    accentColor: '#FB7185',
  },
  {
    name: 'Noah Park',
    imageUrl:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=800&q=80',
    category: 'Fitness Training',
    tagline: 'Strength that scales with you',
    bio: 'NSCA-CPT. Hybrid training for desk workers: mobility first, then progressive overload. Remote form checks included.',
    rating: 4.7,
    reviewCount: 95,
    accentColor: '#38BDF8',
  },
  {
    name: 'Amara Okafor',
    imageUrl:
      'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?w=800&q=80',
    category: 'Nutrition',
    tagline: 'Food plans that feel human',
    bio: 'Registered dietitian for busy professionals. No crash diets—just sustainable macros, grocery templates, and quick meal builds.',
    rating: 4.9,
    reviewCount: 167,
    accentColor: '#FBBF24',
  },
];

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI in server/.env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const count = await Provider.countDocuments();
  if (count > 0) {
    console.log(`Providers collection already has ${count} documents. Skipping seed.`);
    await mongoose.disconnect();
    return;
  }
  await Provider.insertMany(sample);
  console.log(`Seeded ${sample.length} providers.`);
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

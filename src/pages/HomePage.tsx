import { Categories } from '../components/landing/Categories'
import { Footer } from '../components/landing/Footer'
import { Hero } from '../components/landing/Hero'
import { Join } from '../components/landing/Join'
import { Steps } from '../components/landing/Steps'
import { Trust } from '../components/landing/Trust'

export function HomePage() {
  return (
    <>
      <Hero />
      <main>
        <Categories />
        <Steps />
        <Trust />
        <Join />
      </main>
      <Footer />
    </>
  )
}

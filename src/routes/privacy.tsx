import { createFileRoute } from "@tanstack/react-router";
import { SocialPage } from "@/components/social";
import { viewer } from "@/lib/social/social.functions";

export const Route = createFileRoute("/privacy")({
  loader: () => viewer(),
  head: () => ({
    meta: [
      { title: "Privacy on dogear" },
      {
        name: "description",
        content: "What dogear keeps, what it sends to other companies, and how to delete it.",
      },
    ],
  }),
  component: Privacy,
});

// Every line here describes what the code does. Change them together.
function Privacy() {
  const v = Route.useLoaderData();
  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>What dogear keeps, and what it doesn't</h1>
        <p className="f-lead">
          Dogear doesn't save the writing you paste in. It keeps an account only if you make one.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>Your writing</h2>
        <p>
          When you ask for books, a close reading or a theme, your words go to dogear's server, then
          through Vercel AI Gateway to an AI model. Google's Gemini finds themes and books.
          DeepSeek, an open model, writes the close reading, and Vercel picks which company runs it
          each time. Dogear asks you before the first time. It tells the gateway to use only
          services that agree not to train on your writing. They may still hold a copy for a while
          under their own rules, so leave out anything you couldn't risk sharing.
        </p>
        <p>
          Dogear's server doesn't store your writing or put it in its logs. Your journal and saved
          books stay in your browser, and clearing your browser's data deletes them.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>Daily limits</h2>
        <p>
          Each connection gets a set number of AI requests and new profiles a day. To count them,
          dogear turns your internet address into a scrambled code that changes daily, and saves the
          code with the numbers. Old counts are deleted the next time someone uses an AI feature or
          makes a profile on a later day.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>If you make a profile</h2>
        <p>
          All you need is a username. Dogear stores your username, name and bio, and what you log:
          books, articles, themes, feelings, whether you'd pass something on, reviews, dates, likes
          and friends. Star ratings from before themes replaced them are kept too, and you can
          download or delete them with the rest. It also stores the readers you block, the reports
          you send and a scrambled version of your sign-in link. Each sign-in is saved with its
          internet address and browser type.
        </p>
        <p>
          If you joined with an email, dogear also stores that address and a scrambled version of
          your password. Other readers never see your email.
        </p>
        <p>
          A new shelf is open to friends only. You can open it to everyone, and then your new
          thoughts can appear on the front page, or hide it in <a href="/settings">settings</a>.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>Other companies involved</h2>
        <p>
          Vercel hosts the site and Neon hosts the database. Open Library gets the subjects, titles
          and writers that dogear searches for. When you look up a book in the journal or while
          logging one, what you type in the search box goes from your browser to Open Library and
          Wikidata. If you import from Goodreads, your browser sends the books' ISBNs to Open
          Library to find covers. Covers load straight from Open Library. Both sites can see your
          internet address. Dogear has no ads and doesn't sell your data.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>Leaving</h2>
        <p>
          You can download everything or delete your account in <a href="/settings">settings</a>.
          Deleting removes your profile, shelf, reviews and friends from the live database. Reports
          you sent stay, without your name.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>What you can't post</h2>
        <p>
          Dogear turns away usernames with rude words, and bios and reviews with slurs. Imported
          reviews with slurs come in without their text. To report or block a reader, open their
          profile.
        </p>
      </section>
      <section className="f-pad f-sec">
        <h2>Contact</h2>
        <p>
          For a question or a problem,{" "}
          <a href="https://github.com/sotextual/dogear/issues">write to us on GitHub</a>. Anyone can
          read what you post there, so use the report form for problems with a reader.
        </p>
      </section>
    </SocialPage>
  );
}

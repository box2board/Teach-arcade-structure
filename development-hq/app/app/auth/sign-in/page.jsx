import SignInForm from './form';
import { previewLinkOrigin } from './preview-link-origin';

export default function SignIn() {
  return <SignInForm useEmailLink={Boolean(previewLinkOrigin())} />;
}

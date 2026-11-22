using Bridgeway.Web.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace Bridgeway.Web.Pages.Account;

/// <summary>Ends the session. Sign-out is a POST so a link or image on another site cannot trigger it.</summary>
public sealed class LogoutModel(SignInManager<BridgewayUser> signIn) : PageModel
{
    public IActionResult OnGet() => RedirectToPage("/Account/Login");

    public async Task<IActionResult> OnPostAsync()
    {
        await signIn.SignOutAsync();
        return RedirectToPage("/Account/Login");
    }
}

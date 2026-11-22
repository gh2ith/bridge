using System.ComponentModel.DataAnnotations;
using Bridgeway.Web.Data;
using Bridgeway.Web.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;

namespace Bridgeway.Web.Pages.Account;

/// <summary>Where a person replaces the temporary password an administrator set, or changes their password later.</summary>
[Authorize]
public sealed class ChangePasswordModel(
    UserManager<BridgewayUser> users,
    SignInManager<BridgewayUser> signIn,
    BridgewayDbContext db) : BridgewayPageModel("change-password")
{
    [BindProperty, DataType(DataType.Password)] public string CurrentPassword { get; set; } = "";
    [BindProperty, DataType(DataType.Password)] public string NewPassword { get; set; } = "";
    [BindProperty, DataType(DataType.Password)] public string ConfirmPassword { get; set; } = "";

    public bool IsTemporary { get; private set; }
    public string? Error { get; private set; }
    public int MinimumLength => BridgewayIdentityExtensions.MinimumPasswordLength;

    public async Task<IActionResult> OnGetAsync()
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return RedirectToPage("/Account/Login");
        IsTemporary = user.MustChangePassword;
        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return RedirectToPage("/Account/Login");
        IsTemporary = user.MustChangePassword;

        if (NewPassword != ConfirmPassword) return Fail("The new password and its confirmation do not match.");
        if (NewPassword == CurrentPassword) return Fail("Choose a different password from your current one.");

        var result = await users.ChangePasswordAsync(user, CurrentPassword, NewPassword);
        if (!result.Succeeded)
            return Fail(result.Errors.First().Code == "PasswordMismatch" ? "Your current password is incorrect." : result.Errors.First().Description);

        user.MustChangePassword = false;
        await users.UpdateAsync(user);
        // Start a fresh session so the change-password flag leaves the signed-in claims.
        await signIn.RefreshSignInAsync(user);
        var role = await db.UserAccounts.AsNoTracking().Where(a => a.UserId == user.Id).Select(a => a.Role).FirstAsync();
        var dashboard = SignInRoutes.DashboardFor(role);
        if (dashboard is null)
        {
            await signIn.SignOutAsync();
            return Redirect(SignInRoutes.Login);
        }
        return Redirect(dashboard);
    }

    private PageResult Fail(string message)
    {
        Error = message;
        CurrentPassword = NewPassword = ConfirmPassword = "";
        return Page();
    }
}

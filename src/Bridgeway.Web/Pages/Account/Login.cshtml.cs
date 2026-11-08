using Microsoft.AspNetCore.Mvc;

namespace Bridgeway.Web.Pages.Account;

public sealed class LoginModel : BridgewayPageModel
{
    public LoginModel() : base("login") { }

    public void OnGet() { }
}
